import { describe, expect, it } from "vitest";
import { scoreLiquidityQuality } from "../src/index.js";
describe("scoreLiquidityQuality", () => {
  it("scores positive flow as supportive", () => {
    expect(
      scoreLiquidityQuality([
        {
          activityKey: "evm:p",
          poolAddress: "p",
          addCount: 2,
          removeCount: 1,
          netLiquidityDelta: "9",
          evidenceEventIds: ["b", "a"],
        },
      ]),
    ).toEqual([
      {
        activityKey: "evm:p",
        status: "SUPPORTIVE",
        score: 65,
        netLiquidityDelta: "9",
        evidenceEventIds: ["a", "b"],
      },
    ]);
  });
});
