import type { Role } from '@/lib/supabase/types';

export function canManageTokens(role: Role): boolean {
  return role === 'owner' || role === 'admin';
}

export function canInviteMembers(role: Role): boolean {
  return role === 'owner' || role === 'admin';
}

export function canUpdateWorkspace(role: Role): boolean {
  return role === 'owner' || role === 'admin';
}

export function canRemoveMember(actorRole: Role, targetRole: Role): boolean {
  if (actorRole === 'owner') return true;
  if (actorRole === 'admin') return targetRole === 'member';
  return false;
}

export function canChangeRole(actorRole: Role, _targetRole: Role, newRole: Role): boolean {
  if (actorRole === 'owner') return true;
  if (actorRole === 'admin') return newRole !== 'owner';
  return false;
}
