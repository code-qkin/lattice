import { runPaperTrade } from "./paper-trading.js";
import type { PaperExecutionIntent, PaperMarketQuote } from "./paper-execution.js";
import type { PaperPortfolio } from "./paper-portfolio.js";
import type { PaperRiskPolicy } from "./paper-risk.js";

export class PaperTradingSession {
  private readonly history: Array<{
    intentId: string;
    status: "APPLIED" | "REJECTED";
    reason: string;
  }> = [];
  constructor(
    private portfolio: PaperPortfolio,
    private readonly riskPolicy: PaperRiskPolicy,
  ) {}

  execute(intent: PaperExecutionIntent & { market: string }, quote: PaperMarketQuote) {
    const result = runPaperTrade(this.portfolio, intent, quote, this.riskPolicy);
    this.history.push({ intentId: intent.intentId, status: result.status, reason: result.reason });
    if (result.status === "APPLIED") this.portfolio = result.portfolio;
    return result;
  }

  snapshot(): PaperPortfolio {
    return { cash: this.portfolio.cash, positions: { ...this.portfolio.positions } };
  }

  tradeHistory() {
    return this.history.map((entry) => ({ ...entry }));
  }

  snapshotRecord(asOf: string) {
    return { asOf, ...this.snapshot(), tradeHistory: this.tradeHistory() };
  }
}
