import { describe, expect, it } from "vitest";
import { runPaperTrade } from "../src/index.js";

describe("runPaperTrade", () => {
  it("runs risk, fill, and portfolio accounting in order", () => {
    const result = runPaperTrade(
      { cash: "10000", positions: {} },
      {
        intentId: "x",
        market: "BASE/ETH",
        side: "BUY",
        quantity: "2",
        referencePrice: "1000",
        maxSlippageBps: 100,
      },
      { bid: "999", ask: "1000", feeBps: 30 },
      { maxNotional: "3000", maxOpenPositions: 2 },
    );
    expect(result).toMatchObject({
      status: "APPLIED",
      reason: "FILLED",
      portfolio: { cash: "7994", positions: { "BASE/ETH": "2" } },
    });
  });
  it("blocks a trade before simulation when risk exceeds policy", () => {
    expect(
      runPaperTrade(
        { cash: "10000", positions: {} },
        {
          intentId: "x",
          market: "BASE/ETH",
          side: "BUY",
          quantity: "4",
          referencePrice: "1000",
          maxSlippageBps: 100,
        },
        { bid: "999", ask: "1000", feeBps: 30 },
        { maxNotional: "3000", maxOpenPositions: 2 },
      ),
    ).toMatchObject({ status: "REJECTED", reason: "NOTIONAL_LIMIT" });
  });
});
