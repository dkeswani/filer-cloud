import { notFound, redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';
import { createServiceClient } from '@/lib/supabase/server';
import { canManageTokens } from '@/lib/workspaces/permissions';
import { generateToken, hashToken, extractPrefix } from '@/lib/workspaces/tokens';
import TokenList from '@/components/workspaces/TokenList';
import type { AccessToken, Role } from '@/lib/supabase/types';

async function resolveWorkspaceAndRole(slug: string, userId: string) {
  const service = createServiceClient();

  const { data: workspace } = await service
    .from('workspaces')
    .select('id, name, slug')
    .eq('slug', slug)
    .single();

  if (!workspace) return null;

  const { data: membership } = await service
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspace.id)
    .eq('user_id', userId)
    .single();

  if (!membership) return null;

  return { workspace, actorRole: membership.role as Role };
}

async function createToken(formData: FormData) {
  'use server';
  const session = await requireSession();

  const slug = formData.get('slug') as string;
  const name = (formData.get('name') as string).trim();

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) redirect('/workspaces');

  const { workspace, actorRole } = resolved;

  if (!canManageTokens(actorRole)) {
    redirect(`/workspaces/${slug}/tokens?error=${encodeURIComponent('Insufficient permissions')}`);
  }

  const token = generateToken();
  const service = createServiceClient();

  const { error } = await service.from('access_tokens').insert({
    workspace_id: workspace.id,
    name,
    token_hash: hashToken(token),
    token_prefix: extractPrefix(token),
    created_by: session.user.id,
    expires_at: null,
  });

  if (error) {
    redirect(`/workspaces/${slug}/tokens?error=${encodeURIComponent('Failed to create token')}`);
  }

  // Pass the plaintext token as a URL fragment so it's never sent to the server.
  // The client reads it from window.location.hash, displays it once, then clears it.
  redirect(`/workspaces/${slug}/tokens#reveal:${token}`);
}

async function revokeToken(formData: FormData) {
  'use server';
  const session = await requireSession();

  const slug = formData.get('slug') as string;
  const tokenId = formData.get('token_id') as string;

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) redirect('/workspaces');

  const { workspace, actorRole } = resolved;

  if (!canManageTokens(actorRole)) {
    redirect(`/workspaces/${slug}/tokens?error=${encodeURIComponent('Insufficient permissions')}`);
  }

  const service = createServiceClient();
  await service
    .from('access_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', tokenId)
    .eq('workspace_id', workspace.id);

  redirect(`/workspaces/${slug}/tokens`);
}

export default async function TokensPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const { error } = await searchParams;
  const session = await requireSession();

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) notFound();

  const { workspace, actorRole } = resolved;

  if (!canManageTokens(actorRole)) notFound();

  const service = createServiceClient();
  const { data: tokens } = await service
    .from('access_tokens')
    .select('*')
    .eq('workspace_id', workspace.id)
    .is('revoked_at', null)
    .order('created_at', { ascending: false });

  return (
    <main>
      <h1>{workspace.name} — Access tokens</h1>
      {error && <p role="alert">{decodeURIComponent(error)}</p>}
      <TokenList
        tokens={(tokens ?? []) as AccessToken[]}
        slug={slug}
        createToken={createToken}
        revokeToken={revokeToken}
      />
    </main>
  );
}
