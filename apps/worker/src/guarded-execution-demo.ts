import { authorizeGuardedExecution, buildUnsignedEvmPlan, simulateTestnetSubmission, validateTestnetRoute, validateTestnetWallet } from "@lattice/domain";

const policy = { environment: "RESEARCH" as const, executionEnabled: false, signerReady: false, killSwitch: false, maxNotional: "100" };
const result = authorizeGuardedExecution("1", policy);
const route = validateTestnetRoute({ ecosystem: "EVM", chainId: "84532", rpcUrl: "https://sepolia.base.org", signerReady: false });
const wallet = { ecosystem: "EVM" as const, publicAddress: "0x0000000000000000000000000000000000000001", maxSpendPerTrade: "10", funded: false };
const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21000 });
console.log(JSON.stringify({ policy, route, wallet: validateTestnetWallet(wallet), simulation: simulateTestnetSubmission(wallet, "1"), plan, result, liveSubmissionAttempted: false }, null, 2));
