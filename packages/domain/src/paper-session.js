import { runPaperTrade } from "./paper-trading.js";
export class PaperTradingSession {
    portfolio;
    riskPolicy;
    history = [];
    constructor(portfolio, riskPolicy) {
        this.portfolio = portfolio;
        this.riskPolicy = riskPolicy;
    }
    execute(intent, quote) {
        const result = runPaperTrade(this.portfolio, intent, quote, this.riskPolicy);
        this.history.push({ intentId: intent.intentId, status: result.status, reason: result.reason });
        if (result.status === "APPLIED")
            this.portfolio = result.portfolio;
        return result;
    }
    snapshot() {
        return { cash: this.portfolio.cash, positions: { ...this.portfolio.positions } };
    }
    tradeHistory() {
        return this.history.map((entry) => ({ ...entry }));
    }
    snapshotRecord(asOf) {
        return { asOf, ...this.snapshot(), tradeHistory: this.tradeHistory() };
    }
}
//# sourceMappingURL=paper-session.js.map