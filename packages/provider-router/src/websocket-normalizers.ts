import { eventEnvelopeSchema, type EventEnvelope } from "@lattice/contracts";
import { canonicalEvmEventId, canonicalSolanaEventId } from "./canonical.js";

type JsonRecord = Record<string, unknown>;

export function normalizeEvmWebSocketMessage(
  input: unknown,
  providerId: string,
  receivedAt: string,
): EventEnvelope {
  const message = requireRecord(input);
  const chainId = requireString(message, "chainId");
  const transactionHash = requireString(message, "transactionHash");
  const logIndex = requireInteger(message, "logIndex");
  return eventEnvelopeSchema.parse({
    eventId: canonicalEvmEventId(chainId, transactionHash, logIndex),
    chainId,
    ecosystem: "EVM",
    eventType: requireString(message, "eventType"),
    source: providerId,
    receivedAt,
    ...(optionalString(message, "chainTimestamp") ? { chainTimestamp: message.chainTimestamp } : {}),
    blockNumberOrSlot: requireString(message, "blockNumber"),
    txHashOrSignature: transactionHash,
    eventIndex: logIndex,
    payload: requireRecord(message.payload),
    version: 1,
  });
}

export function normalizeSolanaWebSocketMessage(
  input: unknown,
  providerId: string,
  receivedAt: string,
): EventEnvelope {
  const message = requireRecord(input);
  const chainId = requireString(message, "chainId");
  const signature = requireString(message, "signature");
  const instructionIndex = requireInteger(message, "instructionIndex");
  return eventEnvelopeSchema.parse({
    eventId: canonicalSolanaEventId(chainId, signature, instructionIndex),
    chainId,
    ecosystem: "SOLANA",
    eventType: requireString(message, "eventType"),
    source: providerId,
    receivedAt,
    ...(optionalString(message, "chainTimestamp") ? { chainTimestamp: message.chainTimestamp } : {}),
    blockNumberOrSlot: requireString(message, "slot"),
    txHashOrSignature: signature,
    eventIndex: instructionIndex,
    payload: requireRecord(message.payload),
    version: 1,
  });
}

function requireRecord(value: unknown): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected a JSON object");
  }
  return value as JsonRecord;
}

function requireString(record: JsonRecord, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.length === 0) throw new Error(`Expected ${key} string`);
  return value;
}

function optionalString(record: JsonRecord, key: string): boolean {
  return typeof record[key] === "string";
}

function requireInteger(record: JsonRecord, key: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error(`Expected non-negative ${key} integer`);
  }
  return value;
}
