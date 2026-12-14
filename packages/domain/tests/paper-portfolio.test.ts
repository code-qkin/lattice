import { describe, expect, it } from "vitest";
import { applyPaperFill } from "../src/index.js";

const portfolio = { cash: "10000", positions: {} };

describe("applyPaperFill", () => {
  it("applies buy and sell fills with fees", () => {
    const bought = applyPaperFill(portfolio, {
      market: "BASE/ETH",
      side: "BUY",
      quantity: "2",
      price: "1000",
      fee: "10",
    });
    expect(bought).toMatchObject({
      status: "APPLIED",
      portfolio: { cash: "7990", positions: { "BASE/ETH": "2" } },
    });
    const sold = applyPaperFill(bought.portfolio, {
      market: "BASE/ETH",
      side: "SELL",
      quantity: "1",
      price: "1100",
      fee: "5",
    });
    expect(sold).toMatchObject({
      status: "APPLIED",
      portfolio: { cash: "9085", positions: { "BASE/ETH": "1" } },
    });
  });
  it("rejects insufficient cash and position", () => {
    expect(
      applyPaperFill(portfolio, {
        market: "X",
        side: "BUY",
        quantity: "11",
        price: "1000",
        fee: "0",
      }),
    ).toMatchObject({ status: "REJECTED", reason: "INSUFFICIENT_CASH" });
    expect(
      applyPaperFill(portfolio, { market: "X", side: "SELL", quantity: "1", price: "1", fee: "0" }),
    ).toMatchObject({ status: "REJECTED", reason: "INSUFFICIENT_POSITION" });
  });
});
