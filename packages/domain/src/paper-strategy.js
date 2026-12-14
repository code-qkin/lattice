export function buildPaperSignals(candidates, marketByActivity, quantity, referencePriceByMarket, maxSlippageBps) {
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
                    side: "BUY",
                    quantity,
                    referencePrice,
                    maxSlippageBps,
                },
            ]
            : [];
    });
}
export function runPaperStrategy(session, signals, quotes, _riskPolicy) {
    return signals.map((signal) => {
        const quote = quotes[signal.market];
        if (!quote)
            return { intentId: signal.intentId, status: "REJECTED", reason: "MISSING_QUOTE" };
        const result = session.execute(signal, quote);
        return { intentId: signal.intentId, status: result.status, reason: result.reason };
    });
}
//# sourceMappingURL=paper-strategy.js.map