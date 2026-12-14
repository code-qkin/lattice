import { authorizeGuardedExecution, buildUnsignedEvmPlan, validateTestnetRoute, validateTestnetWallet } from "@lattice/domain";

const route = validateTestnetRoute({ ecosystem: "EVM", chainId: "84532", rpcUrl: "https://sepolia.base.org", signerReady: false });
const wallet = validateTestnetWallet({ ecosystem: "EVM", publicAddress: "0x0000000000000000000000000000000000000001", maxSpendPerTrade: "10", funded: false });
const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21225 });
const guards = authorizeGuardedExecution("1", { environment: "RESEARCH", executionEnabled: false, signerReady: false, killSwitch: false, maxNotional: "10" });
const checks = { route: route.valid, wallet: wallet.valid, unsignedPlan: plan.status === "UNSIGNED_PLAN", executionBlocked: guards.status === "REJECTED" };
console.log(JSON.stringify({ checks, route, wallet, plan, guards, readyForManualTestnet: Object.values(checks).every(Boolean) && guards.reason === "TESTNET_ONLY", signed: false, broadcasted: false }, null, 2));
