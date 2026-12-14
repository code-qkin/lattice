export type JsonRecord = Record<string, unknown>;

export function requireRecord(value: unknown, label: string): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Expected ${label} object`);
  }
  return value as JsonRecord;
}

export function requireStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Expected ${label} string array`);
  }
  return value;
}

export function requireHex(record: JsonRecord, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || !/^0x(?:[0-9a-fA-F]{2})*$/.test(value)) {
    throw new Error(`Expected ${key} hex data`);
  }
  return value;
}

export function requireFixedHex(record: JsonRecord, key: string, bytes: number): string {
  const value = record[key];
  if (typeof value !== "string" || !new RegExp(`^0x[0-9a-fA-F]{${bytes * 2}}$`).test(value)) {
    throw new Error(`Expected ${key} ${bytes}-byte hex value`);
  }
  return value;
}

export function normalizeEvmAddress(value: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) throw new Error("Expected 20-byte EVM address");
  return value.toLowerCase();
}

export function splitAbiWords(data: string): string[] {
  const body = data.slice(2);
  if (body.length % 64 !== 0) throw new Error("ABI data must contain complete 32-byte words");
  return body.match(/.{64}/g) ?? [];
}

export function parseJsonRpcQuantity(value: unknown, label: string): number {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value;
  if (typeof value !== "string" || !/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)$/.test(value)) {
    throw new Error(`Expected ${label} non-negative JSON-RPC quantity`);
  }
  const parsed = Number(BigInt(value));
  if (!Number.isSafeInteger(parsed)) throw new Error(`${label} exceeds safe integer range`);
  return parsed;
}

export function decodeIndexedAddress(topic: string): string {
  if (!/^0x[0-9a-fA-F]{64}$/.test(topic) || !/^0{24}/i.test(topic.slice(2))) {
    throw new Error("Expected indexed address topic");
  }
  return `0x${topic.slice(-40).toLowerCase()}`;
}

export function decodeAbiAddress(word: string): string {
  if (!/^0{24}[0-9a-fA-F]{40}$/.test(word)) throw new Error("Expected ABI address word");
  return `0x${word.slice(-40).toLowerCase()}`;
}

export function decodeUnsigned(word: string, bits: number): bigint {
  const value = BigInt(`0x${word}`);
  const limit = 1n << BigInt(bits);
  if (value >= limit) throw new Error(`Unsigned value exceeds uint${bits}`);
  return value;
}

export function decodeSigned(word: string, bits: number): bigint {
  const raw = BigInt(`0x${word}`);
  const width = BigInt(bits);
  const mask = (1n << width) - 1n;
  const value = raw & mask;
  const signBit = 1n << (width - 1n);
  const decoded = value >= signBit ? value - (1n << width) : value;
  const expected = decoded < 0n ? ((1n << 256n) - (1n << width)) | value : value;
  if (raw !== expected) throw new Error(`Invalid int${bits} ABI sign extension`);
  return decoded;
}
