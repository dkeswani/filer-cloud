import { describe, expect, it } from 'vitest';
import * as tokensModule from './tokens';
import { extractPrefix, generateToken, hashToken } from './tokens';

describe('generateToken', () => {
  it('returns a string starting with fent_', () => {
    expect(generateToken()).toMatch(/^fent_/);
  });

  it('returns exactly 48 characters', () => {
    // "fent_" (5) + 43 chars of base64url (32 bytes)
    expect(generateToken()).toHaveLength(48);
  });

  it('produces unique values on repeated calls', () => {
    const tokens = new Set(Array.from({ length: 20 }, generateToken));
    expect(tokens.size).toBe(20);
  });
});

describe('hashToken', () => {
  it('returns a 64-character hex string', () => {
    expect(hashToken('fent_abc')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is deterministic — same input produces same output', () => {
    expect(hashToken('fent_test')).toBe(hashToken('fent_test'));
  });

  it('produces different output for different tokens', () => {
    expect(hashToken('fent_aaa')).not.toBe(hashToken('fent_bbb'));
  });

  it('produces different output when salt changes', () => {
    const original = process.env.RATE_LIMIT_SALT;
    process.env.RATE_LIMIT_SALT = 'salt-a';
    const hashA = hashToken('fent_test');
    process.env.RATE_LIMIT_SALT = 'salt-b';
    const hashB = hashToken('fent_test');
    process.env.RATE_LIMIT_SALT = original;
    expect(hashA).not.toBe(hashB);
  });
});

describe('extractPrefix', () => {
  it('returns the first 13 characters', () => {
    const token = 'fent_ABCDEFGHIJKLMNOP';
    expect(extractPrefix(token)).toBe('fent_ABCDEFGH');
  });
});

describe('tokens module API surface', () => {
  it('does not export a reverse or decrypt function', () => {
    const exported = Object.keys(tokensModule);
    const forbidden = exported.filter(
      (k) =>
        k.toLowerCase().includes('reverse') ||
        k.toLowerCase().includes('decrypt') ||
        k.toLowerCase().includes('unhash') ||
        k.toLowerCase().includes('recover')
    );
    expect(forbidden).toHaveLength(0);
  });
});
