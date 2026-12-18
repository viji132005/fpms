import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const validPassword = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length >= 12 && value.length <= 128;

export const validEmail = (s: unknown): s is string =>
  typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export function hashPassword(password: string) {
  if (!validPassword(password)) throw Error('Password must contain 12 to 128 characters.');
  const salt = randomBytes(16).toString('hex');
  return ['scrypt', salt, derive(password, salt).toString('hex')].join('$');
}

function derive(password: string, salt: string) {
  return scryptSync(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}

export const encodedPassword = /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/;

export function verifyPassword(password: unknown, encoded: string) {
  if (!validPassword(password) || !encodedPassword.test(encoded)) return false;
  const [, salt, digest] = encoded.split('$');
  return timingSafeEqual(derive(password, salt), Buffer.from(digest, 'hex'));
}

export const temporaryPassword = () => randomBytes(18).toString('base64url');
