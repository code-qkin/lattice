import { eventEnvelopeSchema, type EventEnvelope } from "@lattice/contracts";
import { canonicalSolanaSlotId } from "./canonical.js";

type JsonRecord = Record<string, unknown>;

export interface SolanaSlotSubscriptionState {
  subscriptionId?: number;
}

export function solanaSlotSubscribeRequest() {
  return { jsonrpc: "2.0", id: 1, method: "slotSubscribe", params: [] } as const;
}

export function normalizeSolanaSlotRpcMessage(
  input: unknown,
  options: {
    chainId: string;
    providerId: string;
    receivedAt: string;
    state: SolanaSlotSubscriptionState;
  },
): EventEnvelope | undefined {
  const message = requireRecord(input);
  if (message.id === 1) {
    if (message.error !== undefined) throw new Error("Provider rejected slot subscription");
    if (!isNonNegativeSafeInteger(message.result)) {
      throw new Error("Provider returned invalid Solana subscription ID");
    }
    options.state.subscriptionId = message.result;
    return undefined;
  }
  if (message.method !== "slotNotification") return undefined;
  const params = requireRecord(message.params);
  if (
    options.state.subscriptionId !== undefined &&
    params.subscription !== options.state.subscriptionId
  ) {
    throw new Error("Received a Solana event for an unknown subscription");
  }
  const result = requireRecord(params.result);
  const slot = requireSafeInteger(result, "slot");
  requireSafeInteger(result, "parent");
  requireSafeInteger(result, "root");

  return eventEnvelopeSchema.parse({
    eventId: canonicalSolanaSlotId(options.chainId, slot),
    chainId: options.chainId,
    ecosystem: "SOLANA",
    eventType: "BLOCK",
    source: options.providerId,
    receivedAt: options.receivedAt,
    blockNumberOrSlot: String(slot),
    payload: result,
    version: 1,
  });
}

export async function validateSolanaGenesis(
  rpcUrl: string,
  expectedGenesisHash: string,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getGenesisHash", params: [] }),
    signal,
  });
  if (!response.ok) throw new Error(`Solana genesis validation returned HTTP ${response.status}`);
  const payload: unknown = await response.json();
  const message = requireRecord(payload);
  if (message.result !== expectedGenesisHash) {
    throw new Error(`Provider returned unexpected Solana genesis hash ${String(message.result)}`);
  }
}

function requireRecord(value: unknown): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected a Solana JSON-RPC object");
  }
  return value as JsonRecord;
}

function requireSafeInteger(record: JsonRecord, key: string): number {
  const value = record[key];
  if (!isNonNegativeSafeInteger(value)) throw new Error(`Expected non-negative ${key} integer`);
  return value;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
