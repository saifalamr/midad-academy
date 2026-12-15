import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { config } from '../config';

function key() {
  const raw = config.STAFF_MFA_ENCRYPTION_KEY;
  if (!raw && config.NODE_ENV !== 'production') return createHash('sha256').update(config.JWT_SECRET).digest();
  if (!raw) throw new Error('STAFF_MFA_ENCRYPTION_KEY is required for teacher authentication');
  const decoded = Buffer.from(raw, 'base64');
  if (decoded.length !== 32) throw new Error('STAFF_MFA_ENCRYPTION_KEY must be 32 base64-encoded bytes');
  return decoded;
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newSecret() {
  const bytes = randomBytes(20);
  let bits = 0, value = 0, result = '';
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { result += alphabet[(value >>> (bits -= 5)) & 31]; }
  }
  if (bits) result += alphabet[(value << (5 - bits)) & 31];
  return result;
}
function decode(secret: string) {
  let bits = 0, value = 0;
  const bytes: number[] = [];
  for (const char of secret) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw new Error('Invalid MFA secret');
    value = (value << 5) | digit; bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits -= 8)) & 255); }
  }
  return Buffer.from(bytes);
}
export function encryptSecret(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return `${iv.toString('base64')}.${cipher.getAuthTag().toString('base64')}.${ciphertext.toString('base64')}`;
}
export function decryptSecret(value: string) {
  const [iv, tag, ciphertext] = value.split('.');
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8');
}
export function matchingStep(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  const secretBytes = decode(secret);
  for (const step of [current, current - 1, current + 1]) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const digest = createHmac('sha1', secretBytes).update(counter).digest();
    const offset = digest[digest.length - 1] & 15;
    const number = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
    const expected = Buffer.from(String(number).padStart(6, '0'));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}
export function newRecoveryCodes() {
  return Array.from({ length: 10 }, () => randomBytes(10).toString('hex').toUpperCase());
}
export function recoveryHash(code: string) {
  return createHmac('sha256', key()).update(code.replace(/[\s-]/g, '').toUpperCase()).digest('hex');
}
export function recoveryFormatValid(code: string) { return /^[A-Fa-f0-9]{20}$/.test(code.replace(/[\s-]/g, '')); }
export function secretFingerprint(secret: string) { return createHash('sha256').update(secret).digest('hex').slice(0, 8); }
