import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

/**
 * Derives a 32-byte AES-256 key strictly from GA4_TOKEN_ENCRYPTION_KEY.
 * Never falls back to a hardcoded secret.
 */
function getGa4EncryptionKey(): Buffer {
  const rawKey = process.env.GA4_TOKEN_ENCRYPTION_KEY;
  if (!rawKey || rawKey.trim().length < 32) {
    const err: any = new Error(
      'GA4_TOKEN_ENCRYPTION_KEY is missing or too short (minimum 32 characters / 64 hex chars required).'
    );
    err.code = 'GA4_ENCRYPTION_KEY_MISSING';
    err.status = 500;
    throw err;
  }

  const trimmed = rawKey.trim();
  // If 64-char hex string, decode directly to 32 bytes; otherwise hash with SHA-256
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
}

/**
 * Encrypts sensitive GA4 OAuth tokens using AES-256-GCM.
 * Format: iv_hex:authTag_hex:ciphertext_hex
 */
export function encryptGa4Token(plainText: string): string {
  if (!plainText) return '';
  const key = getGa4EncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts an AES-256-GCM encrypted GA4 OAuth token.
 */
export function decryptGa4Token(cipherText: string): string {
  if (!cipherText) return '';
  const parts = cipherText.split(':');
  if (parts.length !== 3) {
    throw new Error('INVALID_ENCRYPTED_TOKEN_FORMAT');
  }

  const [ivHex, tagHex, encryptedHex] = parts;
  const key = getGa4EncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
