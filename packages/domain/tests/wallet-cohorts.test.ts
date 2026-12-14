import { describe, expect, it } from "vitest";
import { groupWalletCohorts } from "../src/index.js";

describe("groupWalletCohorts", () => {
  it("groups wallets by deterministic confidence", () => {
    expect(groupWalletCohorts([
      { wallet: "a", score: 84, winRateBps: 6000, realizedPnl: "140", copyable: true, evidenceEventIds: [] },
      { wallet: "b", score: 20, winRateBps: 0, realizedPnl: "-20", copyable: false, evidenceEventIds: [] },
    ])).toEqual([
      { cohort: "HIGH_CONVICTION", wallets: ["a"], count: 1 },
      { cohort: "WATCH", wallets: [], count: 0 },
      { cohort: "REJECTED", wallets: ["b"], count: 1 },
    ]);
  });
});
