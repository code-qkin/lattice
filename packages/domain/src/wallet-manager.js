export function registerManagedWallet(input) {
    if (!input.walletId || !input.label || !input.secretRef)
        throw new Error("wallet metadata is incomplete");
    const addressValid = input.chain === "EVM"
        ? /^0x[0-9a-fA-F]{40}$/.test(input.publicAddress)
        : input.publicAddress.length >= 32 && input.publicAddress.length <= 44;
    if (!addressValid)
        throw new Error("invalid public wallet address");
    if (!/^\d+$/.test(input.maxSpendPerTrade) || input.maxSpendPerTrade === "0")
        throw new Error("invalid wallet spend cap");
    return { ...input, status: "ACTIVE" };
}
export function revokeManagedWallet(wallet) {
    return { ...wallet, status: "REVOKED" };
}
//# sourceMappingURL=wallet-manager.js.map