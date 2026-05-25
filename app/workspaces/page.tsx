import Link from 'next/link';
import { requireSession } from '@/lib/auth/session';
import { createServiceClient } from '@/lib/supabase/server';
import WorkspaceCard from '@/components/workspaces/WorkspaceCard';
import type { Workspace, WorkspaceMember } from '@/lib/supabase/types';

export default async function WorkspacesPage() {
  const session = await requireSession();
  const service = createServiceClient();

  const { data: memberships } = await service
    .from('workspace_members')
    .select('workspace_id, role')
    .eq('user_id', session.user.id);

  const members = (memberships ?? []) as Pick<WorkspaceMember, 'workspace_id' | 'role'>[];
  const workspaceIds = members.map((m) => m.workspace_id);

  const workspaces: Workspace[] =
    workspaceIds.length > 0
      ? ((await service.from('workspaces').select('*').in('id', workspaceIds).order('created_at'))
          .data ?? [])
      : [];

  const roleByWorkspace = Object.fromEntries(members.map((m) => [m.workspace_id, m.role]));

  return (
    <main>
      <h1>Workspaces</h1>
      <Link href="/workspaces/new">New workspace</Link>
      {workspaces.length === 0 ? (
        <p>No workspaces yet. Create one to get started.</p>
      ) : (
        <ul>
          {workspaces.map((ws) => (
            <li key={ws.id}>
              <WorkspaceCard workspace={ws} role={roleByWorkspace[ws.id] ?? 'member'} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
