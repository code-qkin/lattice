import { describe, expect, it } from "vitest";
import { scoreWallets } from "../src/index.js";

describe("scoreWallets", () => {
  it("scores repeatable profitable wallets and preserves evidence", () => {
    expect(scoreWallets([{ wallet: "0xabc", tradeCount: 10, winningTrades: 8, realizedPnl: "120", medianHoldSeconds: 600, evidenceEventIds: ["e2", "e1", "e1"] }])).toEqual([
      { wallet: "0xabc", score: 92, winRateBps: 8000, realizedPnl: "120", copyable: true, evidenceEventIds: ["e1", "e2"] },
    ]);
  });
});
