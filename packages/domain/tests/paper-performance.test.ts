import { describe, expect, it } from "vitest";
import { calculatePaperPerformance } from "../src/index.js";

describe("calculatePaperPerformance", () => {
  it("calculates marked equity and net PnL", () => {
    expect(
      calculatePaperPerformance({
        initialCash: "1000",
        portfolio: { cash: "700", positions: { "BASE/ETH": "2" } },
        marks: { "BASE/ETH": "200" },
      }),
    ).toEqual({ cash: "700", positionValue: "400", equity: "1100", netPnl: "100" });
  });
});
