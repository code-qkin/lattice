import { describe, expect, it } from "vitest";
import { PaperTradingSession } from "../src/index.js";

describe("PaperTradingSession", () => {
  it("carries accepted portfolio state across trades", () => {
    const session = new PaperTradingSession(
      { cash: "10000", positions: {} },
      { maxNotional: "5000", maxOpenPositions: 2 },
    );
    const intent = {
      intentId: "x",
      market: "BASE/ETH",
      side: "BUY" as const,
      quantity: "2",
      referencePrice: "1000",
      maxSlippageBps: 100,
    };
    expect(session.execute(intent, { bid: "999", ask: "1000", feeBps: 30 }).status).toBe("APPLIED");
    expect(session.snapshot()).toEqual({ cash: "7994", positions: { "BASE/ETH": "2" } });
    expect(session.tradeHistory()).toEqual([
      { intentId: "x", status: "APPLIED", reason: "FILLED" },
    ]);
    expect(session.snapshotRecord("2026-09-10T00:00:00.000Z")).toMatchObject({
      asOf: "2026-09-10T00:00:00.000Z",
      cash: "7994",
      tradeHistory: [{ intentId: "x", status: "APPLIED" }],
    });
  });
});
