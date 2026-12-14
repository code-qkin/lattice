export function applyPaperFill(portfolio, fill) {
    let quantity, price, fee, cash, position;
    try {
        quantity = positive(fill.quantity);
        price = positive(fill.price);
        fee = nonNegative(fill.fee);
        cash = nonNegative(portfolio.cash);
        position = nonNegative(portfolio.positions[fill.market] ?? "0");
    }
    catch {
        return { status: "REJECTED", reason: "INVALID_FILL", portfolio };
    }
    const notional = quantity * price;
    const next = { cash, position };
    if (fill.side === "BUY") {
        if (cash < notional + fee)
            return { status: "REJECTED", reason: "INSUFFICIENT_CASH", portfolio };
        next.cash -= notional + fee;
        next.position += quantity;
    }
    else {
        if (position < quantity)
            return { status: "REJECTED", reason: "INSUFFICIENT_POSITION", portfolio };
        next.cash += notional - fee;
        next.position -= quantity;
    }
    return {
        status: "APPLIED",
        portfolio: {
            cash: next.cash.toString(),
            positions: { ...portfolio.positions, [fill.market]: next.position.toString() },
        },
    };
}
function positive(value) {
    if (!/^\d+$/.test(value) || value === "0")
        throw new Error("positive integer required");
    return BigInt(value);
}
function nonNegative(value) {
    if (!/^\d+$/.test(value))
        throw new Error("non-negative integer required");
    return BigInt(value);
}
//# sourceMappingURL=paper-portfolio.js.map