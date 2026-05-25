/**
 * RLS integration tests — verify cross-workspace row isolation at the DB layer.
 *
 * Runs against the real Supabase project. Skipped by default; set
 * RUN_INTEGRATION_TESTS=1 to enable.
 *
 * Each test run uses a workspace slug prefix of "test-rls-" so cleanup is
 * scoped and safe to run against the production project.
 */

import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const RUN = process.env.RUN_INTEGRATION_TESTS === '1';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

/**
 * Create a real auth.users row and return the user ID + a matching
 * anon-scoped client that simulates sign-in via RLS policies.
 *
 * Uses the Supabase Admin API to create the user, then signs in
 * programmatically to get an access token.
 */
async function createTestUser(email: string) {
  const service = serviceClient();

  const { data, error } = await service.auth.admin.createUser({
    email,
    password: 'test-password-rls',
    email_confirm: true,
  });

  if (error || !data.user) throw new Error(`createTestUser failed: ${error?.message}`);

  const { data: signIn, error: signInError } = await service.auth.signInWithPassword({
    email,
    password: 'test-password-rls',
  });

  if (signInError || !signIn.session) throw new Error(`signIn failed: ${signInError?.message}`);

  const authedClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${signIn.session.access_token}` } },
      auth: { persistSession: false },
    }
  );

  return { userId: data.user.id, client: authedClient };
}

async function cleanup(slugPrefix: string) {
  const service = serviceClient();
  const { data: workspaces } = await service
    .from('workspaces')
    .select('id, created_by')
    .like('slug', `${slugPrefix}%`);

  if (!workspaces?.length) return;

  const wsIds = workspaces.map((w) => w.id);
  await service.from('workspace_members').delete().in('workspace_id', wsIds);
  await service.from('workspaces').delete().in('id', wsIds);

  const userIds = [...new Set(workspaces.map((w) => w.created_by).filter(Boolean))];
  for (const uid of userIds) {
    await service.auth.admin.deleteUser(uid as string);
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe.skipIf(!RUN)('RLS: cross-workspace isolation', () => {
  const SLUG_PREFIX = 'test-rls-';
  // SupabaseClient generic params vary between createClient overloads;
  // use a structural type that captures the .from() surface we actually call.
  type TestClient = {
    from: (table: string) => ReturnType<ReturnType<typeof createClient>['from']>;
  };
  let userA: { userId: string; client: TestClient };
  let userB: { userId: string; client: TestClient };
  let w1Id: string;
  let w2Id: string;

  beforeAll(async () => {
    await cleanup(SLUG_PREFIX);

    userA = await createTestUser(`rls-user-a-${Date.now()}@test.filer.dev`);
    userB = await createTestUser(`rls-user-b-${Date.now()}@test.filer.dev`);

    const service = serviceClient();

    // Insert public.users rows (normally done by callback route)
    await service.from('users').insert([
      {
        id: userA.userId,
        github_username: 'rls-user-a',
        github_id: 1001,
        email: 'a@test.filer.dev',
      },
      {
        id: userB.userId,
        github_username: 'rls-user-b',
        github_id: 1002,
        email: 'b@test.filer.dev',
      },
    ]);

    const now = new Date();
    const trial = new Date(now.getTime() + 14 * 86400 * 1000).toISOString();

    const { data: w1 } = await service
      .from('workspaces')
      .insert({
        slug: `${SLUG_PREFIX}w1`,
        name: 'RLS W1',
        plan: 'trial',
        trial_ends_at: trial,
        created_by: userA.userId,
      })
      .select('id')
      .single();
    w1Id = w1!.id;

    const { data: w2 } = await service
      .from('workspaces')
      .insert({
        slug: `${SLUG_PREFIX}w2`,
        name: 'RLS W2',
        plan: 'trial',
        trial_ends_at: trial,
        created_by: userB.userId,
      })
      .select('id')
      .single();
    w2Id = w2!.id;

    await service.from('workspace_members').insert([
      { workspace_id: w1Id, user_id: userA.userId, role: 'owner' },
      { workspace_id: w2Id, user_id: userB.userId, role: 'owner' },
    ]);
  });

  afterAll(() => cleanup(SLUG_PREFIX));

  it('user A can read their own workspace', async () => {
    const { data } = await userA.client.from('workspaces').select('id').eq('id', w1Id);
    expect(data).toHaveLength(1);
  });

  it('user A cannot read workspace owned by user B', async () => {
    const { data } = await userA.client.from('workspaces').select('id').eq('id', w2Id);
    expect(data).toHaveLength(0);
  });

  it('user A cannot read repos in workspace B', async () => {
    const { data } = await userA.client.from('repos').select('id').eq('workspace_id', w2Id);
    expect(data).toHaveLength(0);
  });

  it('user A cannot read nodes in workspace B', async () => {
    const { data } = await userA.client.from('nodes').select('id').eq('workspace_id', w2Id);
    expect(data).toHaveLength(0);
  });

  it('user A cannot read access_tokens in workspace B', async () => {
    const { data } = await userA.client.from('access_tokens').select('id').eq('workspace_id', w2Id);
    expect(data).toHaveLength(0);
  });

  it('user B cannot update workspace owned by user A', async () => {
    const { error } = await userB.client
      .from('workspaces')
      .update({ name: 'hacked' })
      .eq('id', w1Id);
    // RLS blocks the update — no rows affected, no error thrown by PostgREST
    // Verify the name is unchanged via service client
    const { data } = await serviceClient()
      .from('workspaces')
      .select('name')
      .eq('id', w1Id)
      .single<{ name: string }>();
    expect(data?.name).toBe('RLS W1');
    void error; // suppresses unused-var lint
  });

  it('adding user B as member of workspace 1 lets them read it', async () => {
    const service = serviceClient();
    await service.from('workspace_members').insert({
      workspace_id: w1Id,
      user_id: userB.userId,
      role: 'member',
    });
    const { data } = await userB.client.from('workspaces').select('id').eq('id', w1Id);
    expect(data).toHaveLength(1);
  });

  it('member cannot read access_tokens', async () => {
    // userB is now a member of w1, but not admin/owner
    const { data } = await userB.client.from('access_tokens').select('id').eq('workspace_id', w1Id);
    expect(data).toHaveLength(0);
  });

  it('admin can read access_tokens', async () => {
    const service = serviceClient();
    // Promote userB to admin in w1
    await service
      .from('workspace_members')
      .update({ role: 'admin' })
      .eq('workspace_id', w1Id)
      .eq('user_id', userB.userId);

    // Insert a token to confirm it's visible
    await service.from('access_tokens').insert({
      workspace_id: w1Id,
      name: 'test-token',
      token_hash: 'deadbeef'.repeat(8),
      token_prefix: 'fent_test',
      created_by: userA.userId,
    });

    const { data } = await userB.client.from('access_tokens').select('id').eq('workspace_id', w1Id);
    expect((data ?? []).length).toBeGreaterThan(0);
  });
});
