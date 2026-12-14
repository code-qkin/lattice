import { describe, expect, it } from "vitest";
import { detectWalletRotations } from "../src/index.js";

describe("detectWalletRotations", () => {
  it("detects an evidence-backed sell then buy route within the window", () => {
    const result = detectWalletRotations([
      { wallet: "w1", soldToken: "USDC", boughtToken: "A", observedAt: "2026-01-01T00:00:00.000Z", eventId: "e1", ecosystem: "EVM", chainId: "1", venue: "dex" },
      { wallet: "w1", soldToken: "A", boughtToken: "B", observedAt: "2026-01-01T00:04:00.000Z", eventId: "e2", ecosystem: "EVM", chainId: "1", venue: "dex" },
    ], { windowSeconds: 300 });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ fromToken: "USDC", toToken: "B", sellEventId: "e1", buyEventId: "e2", gapSeconds: 240 });
  });

  it("does not connect different wallets or exceed the window", () => {
    const result = detectWalletRotations([
      { wallet: "w1", soldToken: "A", boughtToken: "B", observedAt: "2026-01-01T00:00:00.000Z", eventId: "e1", ecosystem: "SOLANA", chainId: "mainnet", venue: "jupiter" },
      { wallet: "w2", soldToken: "B", boughtToken: "C", observedAt: "2026-01-01T00:01:00.000Z", eventId: "e2", ecosystem: "SOLANA", chainId: "mainnet", venue: "jupiter" },
      { wallet: "w1", soldToken: "B", boughtToken: "C", observedAt: "2026-01-01T01:00:00.000Z", eventId: "e3", ecosystem: "SOLANA", chainId: "mainnet", venue: "jupiter" },
    ], { windowSeconds: 300 });
    expect(result).toEqual([]);
  });
});
