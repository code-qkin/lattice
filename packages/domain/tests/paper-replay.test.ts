import { describe, expect, it } from "vitest";
import { PaperTradingSession, runPaperReplay } from "../src/index.js";

describe("runPaperReplay", () => {
  it("evaluates ordered steps and returns an equity summary", () => {
    const policy = { maxNotional: "3000", maxOpenPositions: 5 };
    const session = new PaperTradingSession({ cash: "10000", positions: {} }, policy);
    const result = runPaperReplay(session, "10000", [
      {
        asOf: "2026-09-11T10:00:00Z",
        signals: [{ intentId: "paper:a", market: "BASE/ETH", side: "BUY", quantity: "2", referencePrice: "1000", maxSlippageBps: 100 }],
        quotes: { "BASE/ETH": { bid: "999", ask: "1000", feeBps: 30 } },
        marks: { "BASE/ETH": "1000" },
      },
      { asOf: "2026-09-11T10:01:00Z", signals: [], quotes: {}, marks: { "BASE/ETH": "1100" } },
    ], policy);

    expect(result.steps).toHaveLength(2);
    expect(result.steps[0]?.trades[0]?.status).toBe("APPLIED");
    expect(result.summary.endEquity).toBe("10194");
    expect(result.summary.netChange).toBe("194");
  });
});
