import { describe, expect, it } from "vitest";
import { authorizeApprovedEvmTransaction, authorizeEvmExecution, buildGuardedEvmPreflight, buildUnsignedEvmPlan, selectEvmRoute, simulateEvmSubmission, summarizeEvmRoutes, validateEvmFeeBudget } from "../src/index.js";

const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21_225 });

describe("EVM guarded execution", () => {
  it("selects a private route and falls back safely", () => {
    expect(selectEvmRoute("PRIVATE", [{ route: "PRIVATE", available: false, latencyMs: 90 }, { route: "RELAY", available: true, latencyMs: 140 }, { route: "RPC", available: true, latencyMs: 300 }])).toMatchObject({ status: "FALLBACK", route: "RELAY" });
  });
  it("classifies route health by availability and latency", () => {
    expect(summarizeEvmRoutes([{ route: "PRIVATE", available: true, latencyMs: 90 }, { route: "RELAY", available: true, latencyMs: 240 }, { route: "RPC", available: false, latencyMs: 300 }])).toEqual([
      { route: "PRIVATE", available: true, latencyMs: 90, status: "HEALTHY" },
      { route: "RELAY", available: true, latencyMs: 240, status: "DEGRADED" },
      { route: "RPC", available: false, latencyMs: 300, status: "DOWN" },
    ]);
  });
  it("enforces fee and notional budgets before simulation", () => {
    expect(validateEvmFeeBudget({ gasLimit: 21_225, maxFeePerGasWei: "2", maxPriorityFeePerGasWei: "1", maxFeeBudgetWei: "50000" })).toMatchObject({ valid: true });
    expect(validateEvmFeeBudget({ gasLimit: 21_225, maxFeePerGasWei: "3", maxPriorityFeePerGasWei: "1", maxFeeBudgetWei: "50000" })).toMatchObject({ valid: false, reason: "FEE_BUDGET_EXCEEDED" });
    expect(buildGuardedEvmPreflight({ notional: "101", maxNotional: "100", gasLimit: 21_225, maxFeePerGasWei: "2", maxPriorityFeePerGasWei: "1", maxFeeBudgetWei: "50000" })).toMatchObject({ status: "REJECTED", reason: "NOTIONAL_LIMIT" });
    expect(buildGuardedEvmPreflight({ notional: "1", maxNotional: "100", gasLimit: 21_225, maxFeePerGasWei: "2", maxPriorityFeePerGasWei: "1", maxFeeBudgetWei: "50000" })).toMatchObject({ status: "APPROVED" });
  });
  it("simulates without a signature or broadcast", () => {
    expect(plan.status).toBe("UNSIGNED_PLAN");
    if (plan.status !== "UNSIGNED_PLAN") return;
    expect(simulateEvmSubmission({ plan, funded: true, preferredRoute: "RELAY", routes: [{ route: "RELAY", available: true, latencyMs: 140 }] })).toMatchObject({ status: "SIMULATED", transactionHash: null, broadcasted: false });
  });
  it("rejects unfunded, route-less, and non-testnet execution", () => {
    expect(plan.status).toBe("UNSIGNED_PLAN");
    if (plan.status !== "UNSIGNED_PLAN") return;
    expect(simulateEvmSubmission({ plan, funded: false, preferredRoute: "RPC", routes: [] })).toMatchObject({ status: "REJECTED", reason: "WALLET_NOT_FUNDED" });
    expect(simulateEvmSubmission({ plan, funded: true, preferredRoute: "RPC", routes: [] })).toMatchObject({ status: "REJECTED", reason: "NO_EVM_ROUTE" });
    expect(authorizeEvmExecution("1", { environment: "RESEARCH", executionEnabled: false, signerReady: false, killSwitch: false, maxNotional: "10" })).toMatchObject({ status: "REJECTED", reason: "TESTNET_ONLY" });
  });
  it("requires explicit user approval before authorization", () => {
    const policy = { environment: "RESEARCH" as const, executionEnabled: false, signerReady: true, killSwitch: false, maxNotional: "10" };
    expect(authorizeApprovedEvmTransaction({ approved: false, notional: "1", policy })).toMatchObject({ status: "REJECTED", reason: "USER_APPROVAL_REQUIRED" });
    expect(authorizeApprovedEvmTransaction({ approved: true, notional: "1", policy })).toMatchObject({ status: "REJECTED", reason: "TESTNET_ONLY" });
  });
  it("allows Arc and Robinhood testnet unsigned plans", () => {
    expect(buildUnsignedEvmPlan({ chainId: "5042002", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21_000 }).status).toBe("UNSIGNED_PLAN");
    expect(buildUnsignedEvmPlan({ chainId: "46630", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21_000 }).status).toBe("UNSIGNED_PLAN");
  });
});
