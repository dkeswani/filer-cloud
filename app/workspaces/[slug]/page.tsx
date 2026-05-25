import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';
import { createServiceClient } from '@/lib/supabase/server';
import type { Repo, WorkspaceMember } from '@/lib/supabase/types';

function trialDaysRemaining(trialEndsAt: string): number {
  const ms = new Date(trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

export default async function WorkspaceOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await requireSession();
  const service = createServiceClient();

  const { data: workspace } = await service
    .from('workspaces')
    .select('*')
    .eq('slug', slug)
    .single();

  if (!workspace) notFound();

  const { data: membership } = await service
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspace.id)
    .eq('user_id', session.user.id)
    .single();

  if (!membership) notFound();

  const { data: repos } = await service
    .from('repos')
    .select('*')
    .eq('workspace_id', workspace.id)
    .order('created_at');

  const repoList: Repo[] = repos ?? [];

  const daysLeft =
    workspace.plan === 'trial' && workspace.trial_ends_at
      ? trialDaysRemaining(workspace.trial_ends_at)
      : null;

  return (
    <main>
      <h1>{workspace.name}</h1>
      <p>Plan: {workspace.plan}</p>

      {daysLeft !== null && (
        <p role="status">
          {daysLeft > 0
            ? `Trial ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.`
            : 'Trial has expired.'}
        </p>
      )}

      {workspace.latest_markdown_path && (
        <p>
          <a href={workspace.latest_markdown_path} target="_blank" rel="noreferrer">
            View WORKSPACE-GRAPH.md
          </a>
        </p>
      )}

      <h2>Repos</h2>
      {repoList.length === 0 ? (
        <p>No repos connected yet. Connect a repo to start ingesting data.</p>
      ) : (
        <ul>
          {repoList.map((repo: Repo) => (
            <li key={repo.id}>
              <strong>{repo.display_name}</strong> — {repo.origin_url}
              {repo.last_ingested_at && (
                <span> — last ingested {new Date(repo.last_ingested_at).toLocaleString()}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      <nav>
        <a href={`/workspaces/${slug}/members`}>Members</a>
        {' · '}
        <a href={`/workspaces/${slug}/tokens`}>Tokens</a>
        {(membership as WorkspaceMember).role === 'owner' && (
          <>
            {' · '}
            <a href={`/workspaces/${slug}/billing`}>Billing</a>
          </>
        )}
      </nav>
    </main>
  );
}
