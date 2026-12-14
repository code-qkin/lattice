import { describe, expect, it } from "vitest";
import { scoreTokenGems } from "../src/index.js";

describe("scoreTokenGems", () => {
  it("ranks risk-approved trend gems and rejects unsafe assets", () => {
    expect(scoreTokenGems([{ asset: "NOVA", trendScore: 90, activityScore: 80, liquidityScore: 70, propagation: true, riskApproved: true, evidenceEventIds: ["e2", "e1"] }, { asset: "RISK", trendScore: 100, activityScore: 100, liquidityScore: 100, propagation: true, riskApproved: false, evidenceEventIds: [] }])).toEqual([
      { asset: "NOVA", score: 84, stage: "CONFIRMING", riskApproved: true, evidenceEventIds: ["e1", "e2"] },
      { asset: "RISK", score: 0, stage: "REJECTED", riskApproved: false, evidenceEventIds: [] },
    ]);
  });
});
