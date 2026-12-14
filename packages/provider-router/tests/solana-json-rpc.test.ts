import { describe, expect, it } from "vitest";
import {
  normalizeSolanaSlotRpcMessage,
  solanaSlotSubscribeRequest,
  type SolanaSlotSubscriptionState,
} from "../src/index.js";

describe("Solana JSON-RPC slot normalization", () => {
  it("subscribes read-only and normalizes a canonical slot event", () => {
    expect(solanaSlotSubscribeRequest()).toEqual({
      jsonrpc: "2.0",
      id: 1,
      method: "slotSubscribe",
      params: [],
    });
    const state: SolanaSlotSubscriptionState = {};
    const common = {
      chainId: "mainnet-beta",
      providerId: "solana-public-ws",
      receivedAt: "2026-09-08T17:00:00.000Z",
      state,
    };
    expect(normalizeSolanaSlotRpcMessage({ jsonrpc: "2.0", id: 1, result: 42 }, common)).toBeUndefined();
    expect(
      normalizeSolanaSlotRpcMessage(
        {
          jsonrpc: "2.0",
          method: "slotNotification",
          params: { subscription: 42, result: { parent: 445299955, root: 445299900, slot: 445299956 } },
        },
        common,
      ),
    ).toMatchObject({
      eventId: "solana:mainnet-beta:slot:445299956",
      blockNumberOrSlot: "445299956",
      ecosystem: "SOLANA",
      eventType: "BLOCK",
    });
  });

  it("rejects notifications from a different subscription", () => {
    const state: SolanaSlotSubscriptionState = { subscriptionId: 7 };
    expect(() =>
      normalizeSolanaSlotRpcMessage(
        {
          method: "slotNotification",
          params: { subscription: 8, result: { parent: 1, root: 1, slot: 2 } },
        },
        {
          chainId: "mainnet-beta",
          providerId: "solana-public-ws",
          receivedAt: new Date().toISOString(),
          state,
        },
      ),
    ).toThrow("unknown subscription");
  });
});
