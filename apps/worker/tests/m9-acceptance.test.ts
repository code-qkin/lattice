import { describe, expect, it } from "vitest";
import {
  authorizeEvmExecution,
  buildGuardedEvmPreflight,
  buildUnsignedEvmPlan,
  simulateEvmSubmission,
  summarizeEvmRoutes,
} from "@lattice/domain";

const routes = [
  { route: "PRIVATE" as const, available: false, latencyMs: 90 },
  { route: "RELAY" as const, available: true, latencyMs: 140 },
  { route: "RPC" as const, available: true, latencyMs: 300 },
];

describe("M9 EVM execution acceptance", () => {
  it("covers bounded preflight, fallback routing, and no-broadcast simulation", () => {
    const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21_225 });
    expect(plan.status).toBe("UNSIGNED_PLAN");
    if (plan.status !== "UNSIGNED_PLAN") return;

    expect(buildGuardedEvmPreflight({ notional: plan.value, maxNotional: "1000000000000000", gasLimit: plan.gasLimit, maxFeePerGasWei: "1000000000", maxPriorityFeePerGasWei: "100000000", maxFeeBudgetWei: "30000000000000" })).toMatchObject({ status: "APPROVED", reason: "PREFLIGHT_VALID" });
    expect(simulateEvmSubmission({ plan, funded: true, preferredRoute: "PRIVATE", routes })).toMatchObject({ status: "SIMULATED", route: "RELAY", routeSelection: "FALLBACK", broadcasted: false, transactionHash: null });
    expect(summarizeEvmRoutes(routes)).toMatchObject([{ route: "PRIVATE", status: "DOWN" }, { route: "RELAY", status: "HEALTHY" }, { route: "RPC", status: "DEGRADED" }]);
    expect(authorizeEvmExecution("1", { environment: "RESEARCH", executionEnabled: false, signerReady: false, killSwitch: false, maxNotional: "10" })).toMatchObject({ status: "REJECTED", reason: "TESTNET_ONLY" });
  });

  it("rejects fee-budget and route safety failures", () => {
    expect(buildGuardedEvmPreflight({ notional: "1", maxNotional: "10", gasLimit: 21_225, maxFeePerGasWei: "1000000000", maxPriorityFeePerGasWei: "100000000", maxFeeBudgetWei: "1" })).toMatchObject({ status: "REJECTED", reason: "FEE_BUDGET_EXCEEDED" });
    const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21_225 });
    if (plan.status !== "UNSIGNED_PLAN") return;
    expect(simulateEvmSubmission({ plan, funded: false, preferredRoute: "RPC", routes: [] })).toMatchObject({ status: "REJECTED", reason: "WALLET_NOT_FUNDED", broadcasted: false });
    expect(simulateEvmSubmission({ plan, funded: true, preferredRoute: "RPC", routes: [] })).toMatchObject({ status: "REJECTED", reason: "NO_EVM_ROUTE", broadcasted: false });
  });
});
