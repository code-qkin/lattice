import type { PaperPortfolio } from "./paper-portfolio.js";

export interface PaperPerformanceInput {
  initialCash: string;
  portfolio: PaperPortfolio;
  marks: Record<string, string>;
}

export interface PaperPerformance {
  cash: string;
  positionValue: string;
  equity: string;
  netPnl: string;
}

export function calculatePaperPerformance(input: PaperPerformanceInput): PaperPerformance {
  const cash = positiveOrZero(input.portfolio.cash);
  let positionValue = 0n;
  for (const [market, quantity] of Object.entries(input.portfolio.positions)) {
    const mark = input.marks[market];
    if (mark === undefined) continue;
    positionValue += positiveOrZero(quantity) * positive(mark);
  }
  const equity = cash + positionValue;
  return {
    cash: cash.toString(),
    positionValue: positionValue.toString(),
    equity: equity.toString(),
    netPnl: (equity - positiveOrZero(input.initialCash)).toString(),
  };
}

function positiveOrZero(value: string): bigint {
  if (!/^\d+$/.test(value)) throw new Error("paper values must be non-negative integer strings");
  return BigInt(value);
}
function positive(value: string): bigint {
  const parsed = positiveOrZero(value);
  if (parsed === 0n) throw new Error("paper mark must be positive");
  return parsed;
}
