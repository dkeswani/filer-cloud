import { createHash, getRandomValues } from 'crypto';

export function generateToken(): string {
  const bytes = getRandomValues(new Uint8Array(32));
  return 'fent_' + Buffer.from(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  const salt = process.env.RATE_LIMIT_SALT ?? '';
  return createHash('sha256')
    .update(token + salt)
    .digest('hex');
}

export function extractPrefix(token: string): string {
  return token.slice(0, 13);
}
