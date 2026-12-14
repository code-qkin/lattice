import { describe, expect, it } from "vitest";
import { scoreNftGems } from "../src/index.js";

describe("scoreNftGems", () => {
  it("scores momentum and holder growth while penalizing concentration", () => {
    expect(scoreNftGems([{ collection: "CHROMA", salesMomentum: 90, holderGrowth: 80, liquidityScore: 70, concentrationRisk: 10, riskApproved: true, evidenceEventIds: ["n2", "n1"] }])).toEqual([{ collection: "CHROMA", score: 67, stage: "EARLY", riskApproved: true, evidenceEventIds: ["n1", "n2"] }]);
  });
});
