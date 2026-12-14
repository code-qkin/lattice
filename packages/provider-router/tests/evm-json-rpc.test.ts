import { describe, expect, it } from "vitest";
import { normalizeEvmNewHeadsRpcMessage, type EvmSubscriptionState } from "../src/index.js";

describe("EVM JSON-RPC newHeads normalization", () => {
  it("requires the expected chain before normalizing a head", () => {
    const state: EvmSubscriptionState = { chainValidated: false };
    const common = {
      chainId: "8453",
      expectedHexChainId: "0x2105",
      providerId: "base-ws",
      receivedAt: "2026-09-08T12:00:02.000Z",
      state,
    };

    expect(
      normalizeEvmNewHeadsRpcMessage({ jsonrpc: "2.0", id: 1, result: "0x2105" }, common),
    ).toBeUndefined();
    expect(
      normalizeEvmNewHeadsRpcMessage({ jsonrpc: "2.0", id: 2, result: "sub-1" }, common),
    ).toBeUndefined();
    const event = normalizeEvmNewHeadsRpcMessage(
      {
        jsonrpc: "2.0",
        method: "eth_subscription",
        params: {
          subscription: "sub-1",
          result: { hash: "0xABCD", number: "0x10", timestamp: "0x68c01d40" },
        },
      },
      common,
    );

    expect(event).toMatchObject({
      eventId: "evm:8453:block:0xabcd",
      blockNumberOrSlot: "16",
      ecosystem: "EVM",
      eventType: "BLOCK",
      source: "base-ws",
    });
  });

  it("rejects the wrong chain ID", () => {
    const state: EvmSubscriptionState = { chainValidated: false };
    expect(() =>
      normalizeEvmNewHeadsRpcMessage(
        { jsonrpc: "2.0", id: 1, result: "0x1" },
        {
          chainId: "8453",
          expectedHexChainId: "0x2105",
          providerId: "base-ws",
          receivedAt: new Date().toISOString(),
          state,
        },
      ),
    ).toThrow("unexpected chain ID");
  });
});
