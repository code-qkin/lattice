import { describe, expect, it } from "vitest";
import { simulatePaperExecution } from "../src/index.js";

const intent = {
  intentId: "paper-1",
  side: "BUY" as const,
  quantity: "100",
  referencePrice: "100",
  maxSlippageBps: 100,
};

describe("simulatePaperExecution", () => {
  it("fills within slippage and calculates fees", () => {
    expect(simulatePaperExecution(intent, { bid: "99", ask: "100", feeBps: 30 })).toMatchObject({
      status: "FILLED",
      fillPrice: "100",
      fee: "30",
    });
  });
  it("rejects a quote outside the slippage bound", () => {
    expect(simulatePaperExecution(intent, { bid: "99", ask: "102", feeBps: 30 })).toMatchObject({
      status: "REJECTED",
      reason: "SLIPPAGE_EXCEEDED",
    });
  });
  it("rejects malformed integer inputs without throwing", () => {
    expect(
      simulatePaperExecution(
        { ...intent, quantity: "not-a-number" },
        { bid: "99", ask: "100", feeBps: 30 },
      ),
    ).toMatchObject({ status: "REJECTED", reason: "INVALID_INTENT" });
  });
});
