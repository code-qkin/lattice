import { describe, expect, it } from "vitest";
import { summarizePaperEquity } from "../src/index.js";
describe("summarizePaperEquity", () => {
  it("summarizes change and drawdown", () => {
    expect(
      summarizePaperEquity([
        { asOf: "1", equity: "100" },
        { asOf: "2", equity: "120" },
        { asOf: "3", equity: "90" },
        { asOf: "4", equity: "110" },
      ]),
    ).toEqual({
      startEquity: "100",
      endEquity: "110",
      netChange: "10",
      maxDrawdown: "30",
      profitableSteps: 2,
      losingSteps: 1,
    });
  });
});
