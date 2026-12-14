import { randomBytes, scryptSync, createCipheriv, createDecipheriv } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const VERSION = 1 as const;
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export type VaultRecord = { secretRef: string; secret: string };
export type EncryptedVaultFile = {
  version: typeof VERSION;
  kdf: "scrypt";
  salt: string;
  iv: string;
  tag: string;
  ciphertext: string;
};

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  if (passphrase.length < 12) throw new Error("Vault passphrase must be at least 12 characters");
  return scryptSync(passphrase, salt, KEY_BYTES, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
}

export function encryptVault(records: VaultRecord[], passphrase: string): EncryptedVaultFile {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = deriveKey(passphrase, salt);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify({ records }), "utf8"), cipher.final()]);
  return { version: VERSION, kdf: "scrypt", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), ciphertext: ciphertext.toString("base64") };
}

export function decryptVault(file: EncryptedVaultFile, passphrase: string): VaultRecord[] {
  if (file.version !== VERSION || file.kdf !== "scrypt") throw new Error("Unsupported vault format");
  const key = deriveKey(passphrase, Buffer.from(file.salt, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(file.iv, "base64"));
  decipher.setAuthTag(Buffer.from(file.tag, "base64"));
  const plain = Buffer.concat([decipher.update(Buffer.from(file.ciphertext, "base64")), decipher.final()]);
  const parsed: unknown = JSON.parse(plain.toString("utf8"));
  if (!parsed || typeof parsed !== "object" || !("records" in parsed) || !Array.isArray(parsed.records)) throw new Error("Invalid vault payload");
  return parsed.records as VaultRecord[];
}

export class EncryptedFileVault {
  private records: VaultRecord[];
  private unlocked = false;
  private constructor(private readonly path: string, private readonly passphrase: string, records: VaultRecord[]) { this.records = records; this.unlocked = true; }

  static create(path: string, passphrase: string): EncryptedFileVault {
    const vault = new EncryptedFileVault(path, passphrase, []);
    vault.save();
    return vault;
  }

  static open(path: string, passphrase: string): EncryptedFileVault {
    if (!existsSync(path)) throw new Error("Vault file does not exist");
    const file = JSON.parse(readFileSync(path, "utf8")) as EncryptedVaultFile;
    return new EncryptedFileVault(path, passphrase, decryptVault(file, passphrase));
  }

  put(secretRef: string, secret: string): void {
    if (!this.unlocked) throw new Error("Vault is locked");
    if (!secretRef || !secret) throw new Error("secretRef and secret are required");
    this.records = [...this.records.filter((r) => r.secretRef !== secretRef), { secretRef, secret }];
    this.save();
  }

  has(secretRef: string): boolean { return this.records.some((r) => r.secretRef === secretRef); }
  /** Internal use only: callers must gate this behind explicit vault unlock and never log the result. */
  get(secretRef: string): string | undefined { return this.records.find((r) => r.secretRef === secretRef)?.secret; }
  listRefs(): string[] { return this.records.map((r) => r.secretRef); }
  remove(secretRef: string): void { this.records = this.records.filter((r) => r.secretRef !== secretRef); this.save(); }
  lock(): void { this.records = []; this.unlocked = false; }

  private save(): void {
    writeFileSync(this.path, JSON.stringify(encryptVault(this.records, this.passphrase)), { encoding: "utf8", mode: 0o600 });
    try { chmodSync(this.path, 0o600); } catch { /* Windows may not support POSIX mode */ }
  }
}

export function verifyVaultPassphrase(path: string, passphrase: string): boolean {
  try { EncryptedFileVault.open(path, passphrase); return true; } catch { return false; }
}
