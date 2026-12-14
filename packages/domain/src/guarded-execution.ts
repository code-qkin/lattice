export interface GuardedExecutionPolicy {
  environment: "RESEARCH" | "PAPER" | "TESTNET" | "MAINNET";
  executionEnabled: boolean;
  signerReady: boolean;
  killSwitch: boolean;
  maxNotional: string;
}

export interface TestnetRouteConfig {
  ecosystem: "EVM" | "SOLANA";
  chainId: string;
  rpcUrl: string;
  signerReady: boolean;
}

export interface TestnetWalletConfig {
  ecosystem: "EVM" | "SOLANA";
  publicAddress: string;
  maxSpendPerTrade: string;
  funded: boolean;
}

export function validateTestnetWallet(wallet: TestnetWalletConfig) {
  const addressValid = wallet.ecosystem === "EVM"
    ? /^0x[0-9a-fA-F]{40}$/.test(wallet.publicAddress)
    : wallet.publicAddress.length >= 32 && wallet.publicAddress.length <= 44;
  if (!addressValid) return { valid: false as const, reason: "INVALID_PUBLIC_ADDRESS" as const };
  if (!/^\d+$/.test(wallet.maxSpendPerTrade) || wallet.maxSpendPerTrade === "0") return { valid: false as const, reason: "INVALID_SPEND_CAP" as const };
  return { valid: true as const, reason: "WALLET_CONFIG_VALID" as const };
}

export function simulateTestnetSubmission(wallet: TestnetWalletConfig, notional: string) {
  const validation = validateTestnetWallet(wallet);
  if (!validation.valid) return { status: "REJECTED" as const, reason: validation.reason, broadcasted: false };
  if (!wallet.funded) return { status: "REJECTED" as const, reason: "WALLET_NOT_FUNDED" as const, broadcasted: false };
  if (!/^\d+$/.test(notional) || BigInt(notional) > BigInt(wallet.maxSpendPerTrade)) return { status: "REJECTED" as const, reason: "SPEND_CAP" as const, broadcasted: false };
  return { status: "SIMULATED" as const, reason: "NO_BROADCAST" as const, broadcasted: false };
}

export function buildUnsignedEvmPlan(input: { chainId: string; to: string; value: string; gasLimit: number }) {
  if (!["84532", "5042002", "46630"].includes(input.chainId)) return { status: "REJECTED" as const, reason: "WRONG_TESTNET_CHAIN" as const };
  if (!/^0x[0-9a-fA-F]{40}$/.test(input.to)) return { status: "REJECTED" as const, reason: "INVALID_DESTINATION" as const };
  if (!/^\d+$/.test(input.value) || input.value === "0" || !Number.isInteger(input.gasLimit) || input.gasLimit <= 0) return { status: "REJECTED" as const, reason: "INVALID_TRANSACTION" as const };
  return {
    status: "UNSIGNED_PLAN" as const,
    chainId: input.chainId,
    to: input.to,
    value: input.value,
    gasLimit: input.gasLimit,
    signed: false,
    broadcasted: false,
  };
}

export function validateTestnetRoute(config: TestnetRouteConfig) {
  try {
    const url = new URL(config.rpcUrl);
    if (!/^https?:$/.test(url.protocol)) throw new Error("protocol");
  } catch {
    return { valid: false as const, reason: "INVALID_RPC_URL" as const };
  }
  if (!config.chainId || config.chainId.includes("mainnet")) return { valid: false as const, reason: "TESTNET_CHAIN_REQUIRED" as const };
  return { valid: true as const, reason: "ROUTE_VALID" as const };
}

export function authorizeGuardedExecution(notional: string, policy: GuardedExecutionPolicy) {
  if (policy.environment !== "TESTNET") return { status: "REJECTED" as const, reason: "TESTNET_ONLY" as const };
  if (!policy.executionEnabled) return { status: "REJECTED" as const, reason: "EXECUTION_DISABLED" as const };
  if (!policy.signerReady) return { status: "REJECTED" as const, reason: "SIGNER_NOT_READY" as const };
  if (policy.killSwitch) return { status: "REJECTED" as const, reason: "KILL_SWITCH" as const };
  if (!/^\d+$/.test(notional) || BigInt(notional) > BigInt(policy.maxNotional)) return { status: "REJECTED" as const, reason: "NOTIONAL_LIMIT" as const };
  return { status: "APPROVED" as const, reason: "GUARDS_PASSED" as const };
}
