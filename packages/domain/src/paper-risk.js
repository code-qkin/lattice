export function evaluatePaperRisk(input, policy) {
    if (!/^\d+$/.test(input.notional) ||
        !/^\d+$/.test(policy.maxNotional) ||
        input.openPositions < 0 ||
        policy.maxOpenPositions < 0)
        return { status: "REJECTED", reason: "INVALID_INPUT" };
    if (BigInt(input.notional) > BigInt(policy.maxNotional))
        return { status: "REJECTED", reason: "NOTIONAL_LIMIT" };
    if (input.openPositions > policy.maxOpenPositions)
        return { status: "REJECTED", reason: "POSITION_LIMIT" };
    return { status: "APPROVED", reason: "WITHIN_LIMITS" };
}
//# sourceMappingURL=paper-risk.js.map