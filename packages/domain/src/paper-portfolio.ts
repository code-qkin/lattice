export interface PaperPortfolio {
  cash: string;
  positions: Record<string, string>;
}

export interface PaperFill {
  market: string;
  side: "BUY" | "SELL";
  quantity: string;
  price: string;
  fee: string;
}

export type PaperPortfolioResult =
  | { status: "APPLIED"; portfolio: PaperPortfolio }
  | {
      status: "REJECTED";
      reason: "INVALID_FILL" | "INSUFFICIENT_CASH" | "INSUFFICIENT_POSITION";
      portfolio: PaperPortfolio;
    };

export function applyPaperFill(portfolio: PaperPortfolio, fill: PaperFill): PaperPortfolioResult {
  let quantity: bigint, price: bigint, fee: bigint, cash: bigint, position: bigint;
  try {
    quantity = positive(fill.quantity);
    price = positive(fill.price);
    fee = nonNegative(fill.fee);
    cash = nonNegative(portfolio.cash);
    position = nonNegative(portfolio.positions[fill.market] ?? "0");
  } catch {
    return { status: "REJECTED", reason: "INVALID_FILL", portfolio };
  }
  const notional = quantity * price;
  const next = { cash, position };
  if (fill.side === "BUY") {
    if (cash < notional + fee)
      return { status: "REJECTED", reason: "INSUFFICIENT_CASH", portfolio };
    next.cash -= notional + fee;
    next.position += quantity;
  } else {
    if (position < quantity)
      return { status: "REJECTED", reason: "INSUFFICIENT_POSITION", portfolio };
    next.cash += notional - fee;
    next.position -= quantity;
  }
  return {
    status: "APPLIED",
    portfolio: {
      cash: next.cash.toString(),
      positions: { ...portfolio.positions, [fill.market]: next.position.toString() },
    },
  };
}

function positive(value: string): bigint {
  if (!/^\d+$/.test(value) || value === "0") throw new Error("positive integer required");
  return BigInt(value);
}
function nonNegative(value: string): bigint {
  if (!/^\d+$/.test(value)) throw new Error("non-negative integer required");
  return BigInt(value);
}
