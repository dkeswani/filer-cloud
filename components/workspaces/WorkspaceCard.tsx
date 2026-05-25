import Link from 'next/link';
import type { Role, Workspace } from '@/lib/supabase/types';

function trialDaysRemaining(trialEndsAt: string): number {
  const ms = new Date(trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

export default function WorkspaceCard({ workspace, role }: { workspace: Workspace; role: Role }) {
  const daysLeft =
    workspace.plan === 'trial' && workspace.trial_ends_at
      ? trialDaysRemaining(workspace.trial_ends_at)
      : null;

  return (
    <div>
      <Link href={`/workspaces/${workspace.slug}`}>
        <strong>{workspace.name}</strong>
      </Link>
      <span> ({workspace.slug})</span>
      <span> — {workspace.plan}</span>
      <span> — your role: {role}</span>
      {daysLeft !== null && (
        <span>
          {' '}
          —{' '}
          {daysLeft > 0
            ? `trial: ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`
            : 'trial expired'}
        </span>
      )}
    </div>
  );
}
