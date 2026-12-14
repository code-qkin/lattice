import { describe, expect, it } from "vitest";
import { evaluatePaperRisk } from "../src/index.js";

describe("evaluatePaperRisk", () => {
  it("approves bounded paper risk", () => {
    expect(
      evaluatePaperRisk(
        { notional: "500", openPositions: 1 },
        { maxNotional: "1000", maxOpenPositions: 2 },
      ),
    ).toEqual({ status: "APPROVED", reason: "WITHIN_LIMITS" });
  });
  it("rejects notional and position breaches", () => {
    expect(
      evaluatePaperRisk(
        { notional: "1001", openPositions: 0 },
        { maxNotional: "1000", maxOpenPositions: 2 },
      ).reason,
    ).toBe("NOTIONAL_LIMIT");
    expect(
      evaluatePaperRisk(
        { notional: "1", openPositions: 3 },
        { maxNotional: "1000", maxOpenPositions: 2 },
      ).reason,
    ).toBe("POSITION_LIMIT");
  });
});
