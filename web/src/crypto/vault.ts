// Vault: AES-GCM encryption with PBKDF2 key derivation.
// User password never leaves memory; only ciphertext + salt + iv are persisted.
// Mirrors the model used by Bitwarden / 1Password (zero-knowledge).

const PBKDF2_ITERATIONS = 200_000;
const KEY_LENGTH = 256;
const SALT_BYTES = 16;
const IV_BYTES = 12;

// TS 5.7 narrowed Uint8Array's buffer type, so we pin to ArrayBuffer to keep
// the WebCrypto APIs happy without sprinkling casts everywhere.
export type Bytes = Uint8Array<ArrayBuffer>;

export interface EncryptedBlob {
  ciphertext: ArrayBuffer;
  iv: Bytes;
  salt: Bytes;
  iterations: number;
}

function randomBytes(n: number): Bytes {
  const buf = new Uint8Array(new ArrayBuffer(n));
  crypto.getRandomValues(buf);
  return buf;
}

function utf8(s: string): Bytes {
  const enc = new TextEncoder().encode(s);
  const out = new Uint8Array(new ArrayBuffer(enc.byteLength));
  out.set(enc);
  return out;
}

async function deriveKey(password: string, salt: Bytes, iterations: number): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    utf8(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptString(plaintext: string, password: string): Promise<EncryptedBlob> {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await deriveKey(password, salt, PBKDF2_ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    utf8(plaintext),
  );
  return { ciphertext, iv, salt, iterations: PBKDF2_ITERATIONS };
}

export async function decryptString(blob: EncryptedBlob, password: string): Promise<string> {
  const key = await deriveKey(password, blob.salt, blob.iterations);
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: blob.iv },
      key,
      blob.ciphertext,
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error('密码错误或数据已损坏');
  }
}

// A coarse password-strength check used as a UX nudge — not a security boundary.
export function scorePassword(password: string): { score: 0 | 1 | 2 | 3 | 4; hint: string } {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  const hints = ['太短', '弱', '一般', '良好', '强'] as const;
  return { score: score as 0 | 1 | 2 | 3 | 4, hint: hints[score] };
}
