import { describe, expect, it } from "vitest";
import { estimateLiquidityYield } from "../src/index.js";

describe("estimateLiquidityYield", () => {
  it("annualizes observed fee yield and preserves evidence", () => {
    expect(estimateLiquidityYield({ activityKey: "evm:8453:pool:p", feeBps: 10, elapsedSeconds: 31_536_000, evidenceEventIds: ["e2", "e1", "e1"] })).toEqual({
      activityKey: "evm:8453:pool:p", feeBps: 10, annualizedFeeBps: 10, elapsedSeconds: 31_536_000, evidenceEventIds: ["e1", "e2"],
    });
  });
});
