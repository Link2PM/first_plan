import Dexie, { type Table } from 'dexie';
import type { Bytes, EncryptedBlob } from '@/crypto/vault';

// Persisted form of an exchange credential. Both apiKey and apiSecret are
// stored only as ciphertext; the user's master password is required to decrypt.
export interface StoredCredential {
  id?: number;
  exchange: 'binance';
  label: string;
  createdAt: number;
  // We serialize ArrayBuffer/Uint8Array as plain bytes because Dexie supports it.
  apiKey: SerializedBlob;
  apiSecret: SerializedBlob;
  // Cached read-only check result so we can warn users about over-permissioned keys.
  permissionsChecked?: { canTrade: boolean; canWithdraw: boolean; checkedAt: number };
}

export interface SerializedBlob {
  ciphertext: Bytes;
  iv: Bytes;
  salt: Bytes;
  iterations: number;
}

function toBytes(buf: ArrayBuffer): Bytes {
  const copy = new Uint8Array(new ArrayBuffer(buf.byteLength));
  copy.set(new Uint8Array(buf));
  return copy;
}

export function toSerialized(blob: EncryptedBlob): SerializedBlob {
  return {
    ciphertext: toBytes(blob.ciphertext),
    iv: blob.iv,
    salt: blob.salt,
    iterations: blob.iterations,
  };
}

export function fromSerialized(s: SerializedBlob): EncryptedBlob {
  // Re-copy into a fresh ArrayBuffer to detach from any IndexedDB-managed buffer.
  const ct = new ArrayBuffer(s.ciphertext.byteLength);
  new Uint8Array(ct).set(s.ciphertext);
  return { ciphertext: ct, iv: s.iv, salt: s.salt, iterations: s.iterations };
}

class FeeLensDB extends Dexie {
  credentials!: Table<StoredCredential, number>;

  constructor() {
    super('feelens');
    this.version(1).stores({
      credentials: '++id, exchange, label, createdAt',
    });
  }
}

export const db = new FeeLensDB();
