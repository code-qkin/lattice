import { describe, expect, it } from "vitest";
import { eventToWalletRotationTrade } from "../src/index.js";

describe("eventToWalletRotationTrade", () => {
  it("maps a complete EVM swap and skips incomplete metadata", () => {
    const base = { eventId: "e1", chainId: "1", ecosystem: "EVM" as const, eventType: "SWAP" as const, source: "fixture", receivedAt: "2026-01-01T00:00:00.000Z", txHashOrSignature: "0xtx", version: 1 as const };
    const complete = eventToWalletRotationTrade({ ...base, payload: { schemaVersion: 1, protocolFamily: "UNISWAP_V3", poolAddress: "0x1111111111111111111111111111111111111111", sender: "0x2222222222222222222222222222222222222222", recipient: "0x3333333333333333333333333333333333333333", amount0Delta: "10", amount1Delta: "-20", sqrtPriceX96: "1", liquidity: "1", tick: 0, token0: "0x4444444444444444444444444444444444444444", token1: "0x5555555555555555555555555555555555555555", feeTier: 3000 } });
    expect(complete?.soldToken).toBe("0x4444444444444444444444444444444444444444");
    expect(eventToWalletRotationTrade({ ...base, payload: { schemaVersion: 1, protocolFamily: "UNISWAP_V3", poolAddress: "0x1111111111111111111111111111111111111111", sender: "0x2222222222222222222222222222222222222222", recipient: "0x3333333333333333333333333333333333333333", amount0Delta: "10", amount1Delta: "-20", sqrtPriceX96: "1", liquidity: "1", tick: 0 } })).toBeNull();
  });
});
