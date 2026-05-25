import { describe, expect, it } from 'vitest';
import {
  canChangeRole,
  canInviteMembers,
  canManageTokens,
  canRemoveMember,
  canUpdateWorkspace,
} from './permissions';

describe('canManageTokens', () => {
  it('returns true for owner', () => expect(canManageTokens('owner')).toBe(true));
  it('returns true for admin', () => expect(canManageTokens('admin')).toBe(true));
  it('returns false for member', () => expect(canManageTokens('member')).toBe(false));
});

describe('canInviteMembers', () => {
  it('returns true for owner', () => expect(canInviteMembers('owner')).toBe(true));
  it('returns true for admin', () => expect(canInviteMembers('admin')).toBe(true));
  it('returns false for member', () => expect(canInviteMembers('member')).toBe(false));
});

describe('canUpdateWorkspace', () => {
  it('returns true for owner', () => expect(canUpdateWorkspace('owner')).toBe(true));
  it('returns true for admin', () => expect(canUpdateWorkspace('admin')).toBe(true));
  it('returns false for member', () => expect(canUpdateWorkspace('member')).toBe(false));
});

describe('canRemoveMember', () => {
  it('owner can remove a member', () => expect(canRemoveMember('owner', 'member')).toBe(true));
  it('owner can remove an admin', () => expect(canRemoveMember('owner', 'admin')).toBe(true));
  it('admin can remove a member', () => expect(canRemoveMember('admin', 'member')).toBe(true));
  it('admin cannot remove an owner', () => expect(canRemoveMember('admin', 'owner')).toBe(false));
  it('admin cannot remove another admin', () =>
    expect(canRemoveMember('admin', 'admin')).toBe(false));
  it('member cannot remove anyone', () => expect(canRemoveMember('member', 'member')).toBe(false));
});

describe('canChangeRole', () => {
  it('owner can promote member to admin', () =>
    expect(canChangeRole('owner', 'member', 'admin')).toBe(true));
  it('owner can grant owner role', () =>
    expect(canChangeRole('owner', 'member', 'owner')).toBe(true));
  it('admin can change member to admin', () =>
    expect(canChangeRole('admin', 'member', 'admin')).toBe(true));
  it('admin cannot promote to owner', () =>
    expect(canChangeRole('admin', 'member', 'owner')).toBe(false));
  it('member cannot change any role', () =>
    expect(canChangeRole('member', 'member', 'admin')).toBe(false));
});
