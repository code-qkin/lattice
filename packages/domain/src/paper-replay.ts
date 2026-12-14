import { calculatePaperPerformance, type PaperPerformance } from "./paper-performance.js";
import { summarizePaperEquity } from "./paper-metrics.js";
import { PaperTradingSession } from "./paper-session.js";
import { runPaperStrategy, type PaperStrategySignal } from "./paper-strategy.js";
import type { PaperMarketQuote } from "./paper-execution.js";
import type { PaperRiskPolicy } from "./paper-risk.js";

export interface PaperReplayStep {
  asOf: string;
  signals: readonly PaperStrategySignal[];
  quotes: Record<string, PaperMarketQuote>;
  marks: Record<string, string>;
}

export interface PaperReplayStepResult {
  asOf: string;
  trades: ReturnType<typeof runPaperStrategy>;
  performance: PaperPerformance;
}

export function runPaperReplay(
  session: PaperTradingSession,
  initialCash: string,
  steps: readonly PaperReplayStep[],
  riskPolicy: PaperRiskPolicy,
) {
  const results: PaperReplayStepResult[] = [];
  for (const step of steps) {
    const trades = runPaperStrategy(session, step.signals, step.quotes, riskPolicy);
    results.push({
      asOf: step.asOf,
      trades,
      performance: calculatePaperPerformance({
        initialCash,
        portfolio: session.snapshot(),
        marks: step.marks,
      }),
    });
  }
  const equity = [
    { asOf: "initial", equity: initialCash },
    ...results.map((result) => ({ asOf: result.asOf, equity: result.performance.equity })),
  ];
  return { steps: results, summary: summarizePaperEquity(equity) };
}
