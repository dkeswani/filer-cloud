import { canChangeRole, canInviteMembers, canRemoveMember } from '@/lib/workspaces/permissions';
import type { Role, WorkspaceMember } from '@/lib/supabase/types';

type MemberRow = WorkspaceMember & {
  users: { github_username: string; avatar_url: string | null };
};

const ROLES: Role[] = ['member', 'admin', 'owner'];

export default function MemberList({
  members,
  actorRole,
  actorUserId,
  slug,
  inviteMember,
  removeMember,
  changeRole,
}: {
  members: MemberRow[];
  actorRole: Role;
  actorUserId: string;
  slug: string;
  inviteMember: (fd: FormData) => Promise<void>;
  removeMember: (fd: FormData) => Promise<void>;
  changeRole: (fd: FormData) => Promise<void>;
}) {
  return (
    <div>
      <table>
        <thead>
          <tr>
            <th>GitHub username</th>
            <th>Role</th>
            <th>Joined</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.user_id}>
              <td>@{m.users.github_username}</td>
              <td>
                {canChangeRole(actorRole, m.role, m.role) && m.user_id !== actorUserId ? (
                  <form action={changeRole}>
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="user_id" value={m.user_id} />
                    <input type="hidden" name="current_role" value={m.role} />
                    <select name="new_role" defaultValue={m.role}>
                      {ROLES.filter((r) => r !== 'owner' || actorRole === 'owner').map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button type="submit">Save</button>
                  </form>
                ) : (
                  m.role
                )}
              </td>
              <td>{new Date(m.joined_at).toLocaleDateString()}</td>
              <td>
                {canRemoveMember(actorRole, m.role) && m.user_id !== actorUserId && (
                  <form action={removeMember}>
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="user_id" value={m.user_id} />
                    <input type="hidden" name="role" value={m.role} />
                    <button type="submit">Remove</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {canInviteMembers(actorRole) && (
        <form action={inviteMember}>
          <input type="hidden" name="slug" value={slug} />
          <label htmlFor="github_username">Invite by GitHub username</label>
          <input
            id="github_username"
            name="github_username"
            type="text"
            placeholder="username"
            required
          />
          <button type="submit">Invite</button>
        </form>
      )}
    </div>
  );
}
