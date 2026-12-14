import { describe, expect, it } from "vitest";
import { buildDeterministicResearchThesis, validateResearchThesis } from "../src/index.js";

describe("validateResearchThesis", () => {
  it("builds a bounded deterministic thesis without an external model", () => {
    const thesis = buildDeterministicResearchThesis({ opportunityKey: "NOVA", trendScore: 90, activityScore: 80, liquidityScore: 70, crossChainPropagation: true, evidenceEventIds: ["e2", "e1"], generatedAt: "2026-01-01T00:00:00.000Z" });
    expect(thesis.model).toBe("deterministic-research-v1");
    expect(thesis.confidence).toBe(80);
    expect(thesis.evidenceEventIds).toEqual(["e1", "e2"]);
  });
  it("normalizes evidence and requires a grounded thesis", () => {
    expect(validateResearchThesis({ opportunityKey: "NOVA", thesis: "Activity is accelerating.", catalysts: ["trend", "trend"], risks: ["thin liquidity"], evidenceEventIds: ["e2", "e1", "e1"], confidence: 72, model: "provider/model-v1", generatedAt: "2026-09-11T00:00:00.000Z" })).toMatchObject({ evidenceEventIds: ["e1", "e2"], catalysts: ["trend"] });
  });
});
