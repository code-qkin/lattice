import { describe, expect, it } from "vitest";
import { calculateWalletPnl } from "../src/index.js";

describe("calculateWalletPnl", () => {
  it("matches wallet buys and sells with deterministic realized P&L", () => {
    expect(calculateWalletPnl([
      { wallet: "w", market: "BASE/ETH", side: "BUY", quantity: "2", price: "100", evidenceEventId: "b" },
      { wallet: "w", market: "BASE/ETH", side: "SELL", quantity: "1", price: "130", evidenceEventId: "s" },
    ])).toEqual([{ wallet: "w", tradeCount: 2, winningTrades: 1, realizedPnl: "30", openQuantity: "1", evidenceEventIds: ["b", "s"] }]);
  });
});
