import {
  applyPaperFill,
  type PaperFill,
  type PaperPortfolio,
  type PaperPortfolioResult,
} from "./paper-portfolio.js";
import { evaluatePaperRisk, type PaperRiskPolicy } from "./paper-risk.js";
import {
  simulatePaperExecution,
  type PaperExecutionIntent,
  type PaperMarketQuote,
} from "./paper-execution.js";

export function runPaperTrade(
  portfolio: PaperPortfolio,
  intent: PaperExecutionIntent & { market: string },
  quote: PaperMarketQuote,
  riskPolicy: PaperRiskPolicy,
): { status: "APPLIED" | "REJECTED"; reason: string; portfolio: PaperPortfolio } {
  let notional: string;
  try {
    notional = (BigInt(intent.quantity) * BigInt(intent.referencePrice)).toString();
  } catch {
    return { status: "REJECTED", reason: "INVALID_INPUT", portfolio };
  }
  const risk = evaluatePaperRisk(
    {
      notional,
      openPositions: Object.values(portfolio.positions).filter((value) => value !== "0").length,
    },
    riskPolicy,
  );
  if (risk.status === "REJECTED") return { status: "REJECTED", reason: risk.reason, portfolio };
  const execution = simulatePaperExecution(intent, quote);
  if (execution.status === "REJECTED")
    return { status: "REJECTED", reason: execution.reason, portfolio };
  const fill: PaperFill = {
    market: intent.market,
    side: intent.side,
    quantity: execution.quantity,
    price: execution.fillPrice!,
    fee: execution.fee!,
  };
  const applied: PaperPortfolioResult = applyPaperFill(portfolio, fill);
  return applied.status === "APPLIED"
    ? { status: "APPLIED", reason: "FILLED", portfolio: applied.portfolio }
    : { status: "REJECTED", reason: applied.reason, portfolio };
}
