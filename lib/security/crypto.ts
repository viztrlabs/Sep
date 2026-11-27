import crypto from 'crypto';

let ephemeralEncryptionKey: Buffer | null = null;
let ephemeralAuthSecret: string | null = null;

function getEncryptionKey(): Buffer {
  const configured = process.env.CREDENTIALS_ENCRYPTION_KEY?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (!ephemeralEncryptionKey) {
    ephemeralEncryptionKey = crypto.randomBytes(32);
  }
  return ephemeralEncryptionKey;
}

export function getNextAuthSecret(): string {
  const configured = process.env.NEXTAUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!ephemeralAuthSecret) {
    ephemeralAuthSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralAuthSecret;
}

/**
 * Encrypt sensitive credentials (e.g., GA4 service account private key)
 * with AES-256-GCM authenticated encryption.
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypt AES-256-GCM encrypted credentials on the server only.
 */
export function decryptSecret(payload: string): string {
  if (!payload.startsWith('enc:v1:')) {
    throw new Error('Unsupported encrypted payload format');
  }
  const parts = payload.split(':');
  if (parts.length !== 5) {
    throw new Error('Malformed encrypted payload');
  }
  const [, , ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function fingerprintSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}
