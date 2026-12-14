import { eventEnvelopeSchema, type EventEnvelope } from "@lattice/contracts";
import { canonicalEvmBlockId } from "./canonical.js";

type JsonRecord = Record<string, unknown>;

export interface EvmSubscriptionState {
  chainValidated: boolean;
  subscriptionId?: string;
}

export function evmNewHeadsRequests() {
  return [
    { jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] },
    { jsonrpc: "2.0", id: 2, method: "eth_subscribe", params: ["newHeads"] },
  ] as const;
}

export function normalizeEvmNewHeadsRpcMessage(
  input: unknown,
  options: {
    chainId: string;
    expectedHexChainId: string;
    providerId: string;
    receivedAt: string;
    state: EvmSubscriptionState;
  },
): EventEnvelope | undefined {
  const message = requireRecord(input);
  if (message.id === 1) {
    if (typeof message.result !== "string" || message.result.toLowerCase() !== options.expectedHexChainId) {
      throw new Error(`Provider returned unexpected chain ID ${String(message.result)}`);
    }
    options.state.chainValidated = true;
    return undefined;
  }
  if (message.id === 2) {
    if (message.error !== undefined) throw new Error("Provider rejected newHeads subscription");
    if (typeof message.result !== "string") throw new Error("Provider returned invalid subscription ID");
    options.state.subscriptionId = message.result;
    return undefined;
  }
  if (message.method !== "eth_subscription") return undefined;
  if (!options.state.chainValidated) throw new Error("Provider chain ID has not been validated");
  const params = requireRecord(message.params);
  if (
    options.state.subscriptionId !== undefined &&
    params.subscription !== options.state.subscriptionId
  ) {
    throw new Error("Received an event for an unknown subscription");
  }
  const head = requireRecord(params.result);
  const hash = requireString(head, "hash");
  const number = hexToDecimalString(requireString(head, "number"));
  const timestampSeconds = Number.parseInt(requireString(head, "timestamp"), 16);
  if (!Number.isSafeInteger(timestampSeconds)) throw new Error("Invalid EVM block timestamp");
  const chainTimestamp = new Date(timestampSeconds * 1_000).toISOString();
  const providerLatencyMs = Math.max(0, Date.parse(options.receivedAt) - Date.parse(chainTimestamp));

  return eventEnvelopeSchema.parse({
    eventId: canonicalEvmBlockId(options.chainId, hash),
    chainId: options.chainId,
    ecosystem: "EVM",
    eventType: "BLOCK",
    source: options.providerId,
    receivedAt: options.receivedAt,
    chainTimestamp,
    blockNumberOrSlot: number,
    providerLatencyMs,
    payload: head,
    version: 1,
  });
}

function requireRecord(value: unknown): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected a JSON-RPC object");
  }
  return value as JsonRecord;
}

function requireString(record: JsonRecord, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.length === 0) throw new Error(`Expected ${key} string`);
  return value;
}

function hexToDecimalString(value: string): string {
  if (!/^0x[0-9a-f]+$/i.test(value)) throw new Error("Expected hexadecimal quantity");
  return BigInt(value).toString(10);
}
