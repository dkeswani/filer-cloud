import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';
import { createServiceClient } from '@/lib/supabase/server';
import { canInviteMembers, canRemoveMember, canChangeRole } from '@/lib/workspaces/permissions';
import MemberList from '@/components/workspaces/MemberList';
import type { Role, WorkspaceMember } from '@/lib/supabase/types';

type MemberRow = WorkspaceMember & {
  users: { github_username: string; avatar_url: string | null };
};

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

async function inviteMember(formData: FormData) {
  'use server';
  const session = await requireSession();
  const service = createServiceClient();

  const slug = formData.get('slug') as string;
  const username = (formData.get('github_username') as string).trim().replace(/^@/, '');

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) redirect(`/workspaces`);

  const { workspace, actorRole } = resolved!;

  if (!canInviteMembers(actorRole)) {
    redirect(`/workspaces/${slug}/members?error=${encodeURIComponent('Insufficient permissions')}`);
  }

  const { data: targetUser } = await service
    .from('users')
    .select('id')
    .eq('github_username', username)
    .single();

  if (!targetUser) {
    redirect(
      `/workspaces/${slug}/members?error=${encodeURIComponent(
        `@${username} hasn't signed into Filer Cloud yet. Ask them to visit and sign in with GitHub first.`
      )}`
    );
  }

  const { error } = await service.from('workspace_members').insert({
    workspace_id: workspace.id,
    user_id: targetUser.id,
    role: 'member',
    invited_by: session.user.id,
  });

  if (error) {
    const msg =
      error.code === '23505'
        ? `@${username} is already a member of this workspace`
        : 'Failed to add member';
    redirect(`/workspaces/${slug}/members?error=${encodeURIComponent(msg)}`);
  }

  redirect(`/workspaces/${slug}/members`);
}

async function removeMember(formData: FormData) {
  'use server';
  const session = await requireSession();
  const service = createServiceClient();

  const slug = formData.get('slug') as string;
  const targetUserId = formData.get('user_id') as string;
  const targetRole = formData.get('role') as Role;

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) redirect(`/workspaces`);

  const { workspace, actorRole } = resolved!;

  if (!canRemoveMember(actorRole, targetRole)) {
    redirect(`/workspaces/${slug}/members?error=${encodeURIComponent('Insufficient permissions')}`);
  }

  // Guard: cannot remove the last owner
  if (targetRole === 'owner') {
    const { count } = await service
      .from('workspace_members')
      .select('*', { count: 'exact', head: true })
      .eq('workspace_id', workspace.id)
      .eq('role', 'owner');

    if ((count ?? 0) <= 1) {
      redirect(
        `/workspaces/${slug}/members?error=${encodeURIComponent('Cannot remove the last owner')}`
      );
    }
  }

  await service
    .from('workspace_members')
    .delete()
    .eq('workspace_id', workspace.id)
    .eq('user_id', targetUserId);

  redirect(`/workspaces/${slug}/members`);
}

async function changeRole(formData: FormData) {
  'use server';
  const session = await requireSession();
  const service = createServiceClient();

  const slug = formData.get('slug') as string;
  const targetUserId = formData.get('user_id') as string;
  const currentRole = formData.get('current_role') as Role;
  const newRole = formData.get('new_role') as Role;

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) redirect(`/workspaces`);

  const { workspace, actorRole } = resolved!;

  if (!canChangeRole(actorRole, currentRole, newRole)) {
    redirect(`/workspaces/${slug}/members?error=${encodeURIComponent('Insufficient permissions')}`);
  }

  await service
    .from('workspace_members')
    .update({ role: newRole })
    .eq('workspace_id', workspace.id)
    .eq('user_id', targetUserId);

  redirect(`/workspaces/${slug}/members`);
}

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const { error } = await searchParams;
  const session = await requireSession();
  const service = createServiceClient();

  const resolved = await resolveWorkspaceAndRole(slug, session.user.id);
  if (!resolved) notFound();

  const { workspace, actorRole } = resolved;

  const { data: rawMembers } = await service
    .from('workspace_members')
    .select(
      'workspace_id, user_id, role, invited_by, joined_at, users(github_username, avatar_url)'
    )
    .eq('workspace_id', workspace.id)
    .order('joined_at');

  const members = (rawMembers ?? []) as unknown as MemberRow[];

  return (
    <main>
      <h1>{workspace.name} — Members</h1>
      {error && <p role="alert">{decodeURIComponent(error)}</p>}
      <MemberList
        members={members}
        actorRole={actorRole}
        actorUserId={session.user.id}
        slug={slug}
        inviteMember={inviteMember}
        removeMember={removeMember}
        changeRole={changeRole}
      />
    </main>
  );
}
