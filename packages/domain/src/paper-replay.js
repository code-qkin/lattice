import { calculatePaperPerformance } from "./paper-performance.js";
import { summarizePaperEquity } from "./paper-metrics.js";
import { runPaperStrategy } from "./paper-strategy.js";
export function runPaperReplay(session, initialCash, steps, riskPolicy) {
    const results = [];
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
//# sourceMappingURL=paper-replay.js.map