import { applyPaperFill, } from "./paper-portfolio.js";
import { evaluatePaperRisk } from "./paper-risk.js";
import { simulatePaperExecution, } from "./paper-execution.js";
export function runPaperTrade(portfolio, intent, quote, riskPolicy) {
    let notional;
    try {
        notional = (BigInt(intent.quantity) * BigInt(intent.referencePrice)).toString();
    }
    catch {
        return { status: "REJECTED", reason: "INVALID_INPUT", portfolio };
    }
    const risk = evaluatePaperRisk({
        notional,
        openPositions: Object.values(portfolio.positions).filter((value) => value !== "0").length,
    }, riskPolicy);
    if (risk.status === "REJECTED")
        return { status: "REJECTED", reason: risk.reason, portfolio };
    const execution = simulatePaperExecution(intent, quote);
    if (execution.status === "REJECTED")
        return { status: "REJECTED", reason: execution.reason, portfolio };
    const fill = {
        market: intent.market,
        side: intent.side,
        quantity: execution.quantity,
        price: execution.fillPrice,
        fee: execution.fee,
    };
    const applied = applyPaperFill(portfolio, fill);
    return applied.status === "APPLIED"
        ? { status: "APPLIED", reason: "FILLED", portfolio: applied.portfolio }
        : { status: "REJECTED", reason: applied.reason, portfolio };
}
//# sourceMappingURL=paper-trading.js.map