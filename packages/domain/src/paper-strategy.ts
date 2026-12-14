import { PaperTradingSession } from "./paper-session.js";
import type { PaperMarketQuote } from "./paper-execution.js";
import type { PaperRiskPolicy } from "./paper-risk.js";
export interface PaperStrategySignal {
  intentId: string;
  market: string;
  side: "BUY" | "SELL";
  quantity: string;
  referencePrice: string;
  maxSlippageBps: number;
}
export interface PaperOpportunityCandidate {
  activityKey: string;
  status: "CANDIDATE" | "REJECTED";
}
export function buildPaperSignals(
  candidates: readonly PaperOpportunityCandidate[],
  marketByActivity: Record<string, string>,
  quantity: string,
  referencePriceByMarket: Record<string, string>,
  maxSlippageBps: number,
): PaperStrategySignal[] {
  return candidates
    .filter((candidate) => candidate.status === "CANDIDATE")
    .flatMap((candidate) => {
      const market = marketByActivity[candidate.activityKey];
      const referencePrice = market ? referencePriceByMarket[market] : undefined;
      return market && referencePrice
        ? [
            {
              intentId: `paper:${candidate.activityKey}`,
              market,
              side: "BUY" as const,
              quantity,
              referencePrice,
              maxSlippageBps,
            },
          ]
        : [];
    });
}
export function runPaperStrategy(
  session: PaperTradingSession,
  signals: readonly PaperStrategySignal[],
  quotes: Record<string, PaperMarketQuote>,
  _riskPolicy: PaperRiskPolicy,
) {
  return signals.map((signal) => {
    const quote = quotes[signal.market];
    if (!quote)
      return { intentId: signal.intentId, status: "REJECTED" as const, reason: "MISSING_QUOTE" };
    const result = session.execute(signal, quote);
    return { intentId: signal.intentId, status: result.status, reason: result.reason };
  });
}
