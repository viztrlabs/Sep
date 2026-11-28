import crypto from 'crypto';

let ephemeralEncryptionKey: Buffer | null = null;
let ephemeralAuthSecret: string | null = null;
let ephemeralClientPortalSecret: string | null = null;

function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  );
}

/**
 * Validates that a required server-side secret meets minimum length requirements
 * and fails fast in production runtime instead of falling back to ephemeral keys.
 */
export function requireServerSecret(
  envName: string,
  minLength = 32,
  devFallbackFactory?: () => string
): string {
  const configured = process.env[envName]?.trim();
  const effectiveMin = isProductionRuntime() ? minLength : Math.min(minLength, 16);

  if (configured && configured.length >= effectiveMin) {
    return configured;
  }

  if (isProductionRuntime()) {
    throw new Error(
      `[Security] Missing or weak required environment variable ${envName} (minimum ${minLength} characters in production).`
    );
  }

  if (devFallbackFactory) {
    return devFallbackFactory();
  }

  throw new Error(`[Security] Missing required secret ${envName}.`);
}

function getEncryptionKey(): Buffer {
  const secret = requireServerSecret('CREDENTIALS_ENCRYPTION_KEY', 32, () => {
    if (!ephemeralEncryptionKey) {
      ephemeralEncryptionKey = crypto.randomBytes(32);
    }
    return ephemeralEncryptionKey.toString('hex');
  });
  return crypto.createHash('sha256').update(secret).digest();
}

export function getNextAuthSecret(): string {
  return requireServerSecret('NEXTAUTH_SECRET', 32, () => {
    if (!ephemeralAuthSecret) {
      ephemeralAuthSecret = crypto.randomBytes(32).toString('hex');
    }
    return ephemeralAuthSecret;
  });
}

export function getClientPortalSecret(): string {
  const configured = process.env.CLIENT_PORTAL_SECRET?.trim();
  if (configured && configured.length >= (isProductionRuntime() ? 32 : 16)) {
    return configured;
  }
  const nextAuthConfigured = process.env.NEXTAUTH_SECRET?.trim();
  if (nextAuthConfigured && nextAuthConfigured.length >= (isProductionRuntime() ? 32 : 16)) {
    return crypto.createHash('sha256').update(`client-portal:${nextAuthConfigured}`).digest('hex');
  }
  if (isProductionRuntime()) {
    throw new Error(
      '[Security] Missing or weak CLIENT_PORTAL_SECRET (minimum 32 characters in production).'
    );
  }
  if (!ephemeralClientPortalSecret) {
    ephemeralClientPortalSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralClientPortalSecret;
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

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:v1:${salt}:${derived}`;
}

/**
 * Constant-time password/access-code verification supporting:
 * 1) scrypt:v1:<salt>:<hex> (preferred)
 * 2) sha256:<hex> or 64-char hex SHA-256 digest (existing DB access_code_hash / XR link hashes)
 * 3) legacy plaintext comparison via constant-time SHA-256 digest equality
 */
export function verifyPasswordHash(submitted: string, storedHash: string): boolean {
  if (!submitted || !storedHash) return false;

  if (storedHash.startsWith('scrypt:v1:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 4) return false;
    const [, , salt, expectedHex] = parts;
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = crypto.scryptSync(submitted, salt, expected.length);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  }

  if (storedHash.startsWith('sha256:')) {
    const expectedHex = storedHash.slice(7);
    return timingSafeEqualString(hashToken(submitted), expectedHex);
  }

  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    return timingSafeEqualString(hashToken(submitted), storedHash.toLowerCase());
  }

  return timingSafeEqualString(submitted, storedHash);
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function signHmacPayload(payload: Record<string, unknown>, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyHmacPayload<T extends Record<string, unknown>>(
  token: string,
  secret: string
): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!timingSafeEqualString(providedSig, expectedSig)) {
    return null;
  }

  try {
    const json = Buffer.from(encoded, 'base64url').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
