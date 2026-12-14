import { describe, expect, it } from "vitest";
import { detectPropagation } from "../src/index.js";
describe("detectPropagation", () => {
  it("marks cross-ecosystem observations as propagating", () => {
    expect(
      detectPropagation([
        { correlationKey: "asset:x", ecosystem: "EVM", observedAt: "1", evidenceEventIds: ["e1"] },
        {
          correlationKey: "asset:x",
          ecosystem: "SOLANA",
          observedAt: "2",
          evidenceEventIds: ["e2"],
        },
      ]),
    ).toEqual([
      {
        correlationKey: "asset:x",
        status: "PROPAGATING",
        ecosystems: ["EVM", "SOLANA"],
        evidenceEventIds: ["e1", "e2"],
      },
    ]);
  });
});
