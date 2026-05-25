'use client';

import { useEffect, useState } from 'react';
import type { AccessToken } from '@/lib/supabase/types';

export default function TokenList({
  tokens,
  slug,
  createToken,
  revokeToken,
}: {
  tokens: AccessToken[];
  slug: string;
  createToken: (fd: FormData) => Promise<void>;
  revokeToken: (fd: FormData) => Promise<void>;
}) {
  const [revealedToken, setRevealedToken] = useState<string | null>(null);

  // Read the one-time token from the URL fragment on mount and immediately clear it.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith('#reveal:')) return;
    const token = hash.slice('#reveal:'.length);
    history.replaceState(null, '', window.location.pathname);
    setRevealedToken(token);
  }, []);

  return (
    <div>
      {revealedToken && (
        <div role="alert">
          <strong>Copy this token now — it will not be shown again.</strong>
          <pre>{revealedToken}</pre>
          <button onClick={() => setRevealedToken(null)}>Dismiss</button>
        </div>
      )}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Prefix</th>
            <th>Created</th>
            <th>Last used</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {tokens.length === 0 ? (
            <tr>
              <td colSpan={5}>No active tokens. Create one below.</td>
            </tr>
          ) : (
            tokens.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>
                  <code>{t.token_prefix}…</code>
                </td>
                <td>{new Date(t.created_at).toLocaleDateString()}</td>
                <td>{t.last_used_at ? new Date(t.last_used_at).toLocaleDateString() : 'Never'}</td>
                <td>
                  <form action={revokeToken}>
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="token_id" value={t.id} />
                    <button type="submit">Revoke</button>
                  </form>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <form action={createToken}>
        <input type="hidden" name="slug" value={slug} />
        <label htmlFor="token-name">Token name</label>
        <input
          id="token-name"
          name="name"
          type="text"
          required
          placeholder="ci-prod"
          maxLength={80}
        />
        <button type="submit">Create token</button>
      </form>
    </div>
  );
}
