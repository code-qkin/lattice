export function validateTestnetWallet(wallet) {
    const addressValid = wallet.ecosystem === "EVM"
        ? /^0x[0-9a-fA-F]{40}$/.test(wallet.publicAddress)
        : wallet.publicAddress.length >= 32 && wallet.publicAddress.length <= 44;
    if (!addressValid)
        return { valid: false, reason: "INVALID_PUBLIC_ADDRESS" };
    if (!/^\d+$/.test(wallet.maxSpendPerTrade) || wallet.maxSpendPerTrade === "0")
        return { valid: false, reason: "INVALID_SPEND_CAP" };
    return { valid: true, reason: "WALLET_CONFIG_VALID" };
}
export function simulateTestnetSubmission(wallet, notional) {
    const validation = validateTestnetWallet(wallet);
    if (!validation.valid)
        return { status: "REJECTED", reason: validation.reason, broadcasted: false };
    if (!wallet.funded)
        return { status: "REJECTED", reason: "WALLET_NOT_FUNDED", broadcasted: false };
    if (!/^\d+$/.test(notional) || BigInt(notional) > BigInt(wallet.maxSpendPerTrade))
        return { status: "REJECTED", reason: "SPEND_CAP", broadcasted: false };
    return { status: "SIMULATED", reason: "NO_BROADCAST", broadcasted: false };
}
export function buildUnsignedEvmPlan(input) {
    if (!["84532", "5042002", "46630"].includes(input.chainId))
        return { status: "REJECTED", reason: "WRONG_TESTNET_CHAIN" };
    if (!/^0x[0-9a-fA-F]{40}$/.test(input.to))
        return { status: "REJECTED", reason: "INVALID_DESTINATION" };
    if (!/^\d+$/.test(input.value) || input.value === "0" || !Number.isInteger(input.gasLimit) || input.gasLimit <= 0)
        return { status: "REJECTED", reason: "INVALID_TRANSACTION" };
    return {
        status: "UNSIGNED_PLAN",
        chainId: input.chainId,
        to: input.to,
        value: input.value,
        gasLimit: input.gasLimit,
        signed: false,
        broadcasted: false,
    };
}
export function validateTestnetRoute(config) {
    try {
        const url = new URL(config.rpcUrl);
        if (!/^https?:$/.test(url.protocol))
            throw new Error("protocol");
    }
    catch {
        return { valid: false, reason: "INVALID_RPC_URL" };
    }
    if (!config.chainId || config.chainId.includes("mainnet"))
        return { valid: false, reason: "TESTNET_CHAIN_REQUIRED" };
    return { valid: true, reason: "ROUTE_VALID" };
}
export function authorizeGuardedExecution(notional, policy) {
    if (policy.environment !== "TESTNET")
        return { status: "REJECTED", reason: "TESTNET_ONLY" };
    if (!policy.executionEnabled)
        return { status: "REJECTED", reason: "EXECUTION_DISABLED" };
    if (!policy.signerReady)
        return { status: "REJECTED", reason: "SIGNER_NOT_READY" };
    if (policy.killSwitch)
        return { status: "REJECTED", reason: "KILL_SWITCH" };
    if (!/^\d+$/.test(notional) || BigInt(notional) > BigInt(policy.maxNotional))
        return { status: "REJECTED", reason: "NOTIONAL_LIMIT" };
    return { status: "APPROVED", reason: "GUARDS_PASSED" };
}
//# sourceMappingURL=guarded-execution.js.map
