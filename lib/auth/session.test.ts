import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockGetUser = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() =>
    Promise.resolve({
      auth: {
        getSession: mockGetSession,
        getUser: mockGetUser,
      },
    })
  ),
}));

const mockRedirect = vi.fn((path: string) => {
  throw Object.assign(new Error('NEXT_REDIRECT'), { digest: `NEXT_REDIRECT:${path}` });
});

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}));

// Import after mocks are registered
const { getSession, getUser, requireSession } = await import('@/lib/auth/session');

describe('getSession', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns null when no session exists', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    expect(await getSession()).toBeNull();
  });

  it('returns the session when authenticated', async () => {
    const session = { user: { id: 'user-1' }, access_token: 'tok' };
    mockGetSession.mockResolvedValue({ data: { session } });
    expect(await getSession()).toEqual(session);
  });
});

describe('getUser', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns null when getUser errors', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('no user') });
    expect(await getUser()).toBeNull();
  });

  it('returns the user when authenticated', async () => {
    const user = { id: 'user-1', email: 'a@b.com' };
    mockGetUser.mockResolvedValue({ data: { user }, error: null });
    expect(await getUser()).toEqual(user);
  });
});

describe('requireSession', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirects to /signin when no session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    await expect(requireSession()).rejects.toMatchObject({ digest: 'NEXT_REDIRECT:/signin' });
  });

  it('returns the session when authenticated', async () => {
    const session = { user: { id: 'user-1' }, access_token: 'tok' };
    mockGetSession.mockResolvedValue({ data: { session } });
    expect(await requireSession()).toEqual(session);
  });
});
