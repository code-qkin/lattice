import { describe, expect, it } from "vitest";
import { PaperTradingSession, createTrendFollowV1, runPaperReplay, trendFollowV1 } from "@lattice/domain";

describe("M10 strategy evaluation acceptance", () => {
  it("turns a high-confidence candidate into a profitable paper decision", () => {
    const signals = trendFollowV1.buildSignals(
      [{ activityKey: "NOVA", status: "CANDIDATE", score: 90 }, { activityKey: "LOW", status: "CANDIDATE", score: 61 }],
      { NOVA: "BASE/ETH", LOW: "BASE/ETH" },
      { "BASE/ETH": "1000" },
    );
    expect(signals).toHaveLength(1);
    const result = runPaperReplay(
      new PaperTradingSession({ cash: "10000", positions: {} }, { maxNotional: "3000", maxOpenPositions: 5 }),
      "10000",
      [{ asOf: "2026-09-12T12:00:00Z", signals, quotes: { "BASE/ETH": { bid: "999", ask: "1000", feeBps: 30 } }, marks: { "BASE/ETH": "1050" } }],
      { maxNotional: "3000", maxOpenPositions: 5 },
    );
    expect(result.steps[0]?.trades[0]).toMatchObject({ status: "APPLIED", reason: "FILLED" });
    expect(result.summary.netChange).toBe("47");
  });

  it("keeps disabled strategies and unsafe notional paper-only", () => {
    expect(trendFollowV1.enabled).toBe(true);
    expect(createTrendFollowV1(false).buildSignals([{ activityKey: "NOVA", status: "CANDIDATE", score: 90 }], { NOVA: "BASE/ETH" }, { "BASE/ETH": "100" })).toEqual([]);
    const session = new PaperTradingSession({ cash: "10000", positions: {} }, { maxNotional: "10", maxOpenPositions: 5 });
    const result = runPaperReplay(session, "10000", [{ asOf: "2026-09-12T12:00:00Z", signals: [{ intentId: "paper:large", market: "BASE/ETH", side: "BUY", quantity: "1", referencePrice: "100", maxSlippageBps: 100 }], quotes: { "BASE/ETH": { bid: "99", ask: "100", feeBps: 30 } }, marks: { "BASE/ETH": "100" } }], { maxNotional: "10", maxOpenPositions: 5 });
    expect(result.steps[0]?.trades[0]).toMatchObject({ status: "REJECTED", reason: "NOTIONAL_LIMIT" });
  });
});
