import { authorizeGuardedExecution, buildUnsignedEvmPlan, type GuardedExecutionPolicy } from "./guarded-execution.js";

export type EvmExecutionRoute = "RPC" | "PRIVATE" | "RELAY";
export interface EvmRouteHealth { route: EvmExecutionRoute; available: boolean; latencyMs: number; }

export function validateEvmFeeBudget(input: { gasLimit: number; maxFeePerGasWei: string; maxPriorityFeePerGasWei: string; maxFeeBudgetWei: string }) {
  if (!Number.isInteger(input.gasLimit) || input.gasLimit <= 0) return { valid: false as const, reason: "INVALID_GAS_LIMIT" as const };
  if (![input.maxFeePerGasWei, input.maxPriorityFeePerGasWei, input.maxFeeBudgetWei].every((value) => /^\d+$/.test(value))) return { valid: false as const, reason: "INVALID_FEE" as const };
  if (BigInt(input.maxPriorityFeePerGasWei) > BigInt(input.maxFeePerGasWei)) return { valid: false as const, reason: "PRIORITY_FEE_EXCEEDS_MAX_FEE" as const };
  if (BigInt(input.gasLimit) * BigInt(input.maxFeePerGasWei) > BigInt(input.maxFeeBudgetWei)) return { valid: false as const, reason: "FEE_BUDGET_EXCEEDED" as const };
  return { valid: true as const, reason: "FEE_BUDGET_VALID" as const };
}

export function buildGuardedEvmPreflight(input: { notional: string; maxNotional: string; gasLimit: number; maxFeePerGasWei: string; maxPriorityFeePerGasWei: string; maxFeeBudgetWei: string }) {
  if (!/^\d+$/.test(input.notional) || !/^\d+$/.test(input.maxNotional) || BigInt(input.notional) > BigInt(input.maxNotional)) return { status: "REJECTED" as const, reason: "NOTIONAL_LIMIT" as const };
  const fees = validateEvmFeeBudget(input);
  if (!fees.valid) return { status: "REJECTED" as const, reason: fees.reason };
  return { status: "APPROVED" as const, reason: "PREFLIGHT_VALID", maxFeeBudgetWei: input.maxFeeBudgetWei };
}

export function summarizeEvmRoutes(routes: readonly EvmRouteHealth[]) {
  return routes.map((route) => ({
    route: route.route,
    available: route.available,
    latencyMs: route.latencyMs,
    status: !route.available ? "DOWN" as const : route.latencyMs <= 200 ? "HEALTHY" as const : "DEGRADED" as const,
  }));
}

export function selectEvmRoute(preferred: EvmExecutionRoute, routes: readonly EvmRouteHealth[]) {
  const preferredRoute = routes.find((route) => route.route === preferred && route.available);
  if (preferredRoute) return { status: "SELECTED" as const, route: preferredRoute.route, latencyMs: preferredRoute.latencyMs };
  const fallback = ["PRIVATE", "RELAY", "RPC"].map((route) => routes.find((candidate) => candidate.route === route && candidate.available)).find(Boolean);
  return fallback ? { status: "FALLBACK" as const, route: fallback.route, latencyMs: fallback.latencyMs } : { status: "REJECTED" as const, reason: "NO_EVM_ROUTE" as const };
}

export function simulateEvmSubmission(input: {
  plan: ReturnType<typeof buildUnsignedEvmPlan> & { status: "UNSIGNED_PLAN" };
  funded: boolean;
  preferredRoute: EvmExecutionRoute;
  routes: readonly EvmRouteHealth[];
}) {
  if (!input.funded) return { status: "REJECTED" as const, reason: "WALLET_NOT_FUNDED" as const, broadcasted: false };
  const selected = selectEvmRoute(input.preferredRoute, input.routes);
  if (selected.status === "REJECTED") return { ...selected, broadcasted: false };
  return { status: "SIMULATED" as const, reason: "NO_BROADCAST" as const, broadcasted: false, route: selected.route, routeSelection: selected.status, estimatedLatencyMs: selected.latencyMs, transactionHash: null };
}

export function authorizeEvmExecution(notional: string, policy: GuardedExecutionPolicy) {
  return authorizeGuardedExecution(notional, policy);
}

export function authorizeApprovedEvmTransaction(input: { approved: boolean; notional: string; policy: GuardedExecutionPolicy }) {
  if (!input.approved) return { status: "REJECTED" as const, reason: "USER_APPROVAL_REQUIRED" as const };
  return authorizeEvmExecution(input.notional, input.policy);
}
