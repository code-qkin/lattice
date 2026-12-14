import { authorizeGuardedExecution, type GuardedExecutionPolicy } from "./guarded-execution.js";

export type SolanaExecutionRoute = "RPC" | "JITO" | "PROVIDER";

export interface UnsignedSolanaPlan {
  status: "UNSIGNED_PLAN";
  cluster: "devnet" | "testnet";
  payer: string;
  destination: string;
  lamports: string;
  computeUnitLimit: number;
  priorityFeeMicroLamports: number;
  route: SolanaExecutionRoute;
  signed: false;
  broadcasted: false;
}

export interface SolanaRouteHealth {
  route: SolanaExecutionRoute;
  available: boolean;
  latencyMs: number;
}

export function selectSolanaRoute(preferred: SolanaExecutionRoute, routes: readonly SolanaRouteHealth[]) {
  const preferredRoute = routes.find((route) => route.route === preferred && route.available);
  if (preferredRoute) return { status: "SELECTED" as const, route: preferredRoute.route, latencyMs: preferredRoute.latencyMs };
  const fallback = ["JITO", "PROVIDER", "RPC"].map((route) => routes.find((candidate) => candidate.route === route && candidate.available)).find(Boolean);
  return fallback
    ? { status: "FALLBACK" as const, route: fallback.route, latencyMs: fallback.latencyMs }
    : { status: "REJECTED" as const, reason: "NO_SOLANA_ROUTE" as const };
}

export function simulateSolanaSubmission(input: {
  plan: UnsignedSolanaPlan;
  funded: boolean;
  routes: readonly SolanaRouteHealth[];
}) {
  if (!input.funded) return { status: "REJECTED" as const, reason: "WALLET_NOT_FUNDED" as const, broadcasted: false };
  const selected = selectSolanaRoute(input.plan.route, input.routes);
  if (selected.status === "REJECTED") return { ...selected, broadcasted: false };
  return {
    status: "SIMULATED" as const,
    reason: "NO_BROADCAST" as const,
    broadcasted: false,
    route: selected.route,
    routeSelection: selected.status,
    estimatedLatencyMs: selected.latencyMs,
    signature: null,
  };
}

export function buildUnsignedSolanaPlan(input: {
  cluster: string;
  payer: string;
  destination: string;
  lamports: string;
  computeUnitLimit: number;
  priorityFeeMicroLamports: number;
  route: SolanaExecutionRoute;
}): UnsignedSolanaPlan | { status: "REJECTED"; reason: string } {
  if (input.cluster !== "devnet" && input.cluster !== "testnet") return { status: "REJECTED", reason: "TESTNET_CLUSTER_REQUIRED" };
  if (!isBase58Address(input.payer) || !isBase58Address(input.destination)) return { status: "REJECTED", reason: "INVALID_SOLANA_ADDRESS" };
  if (!/^\d+$/.test(input.lamports) || input.lamports === "0") return { status: "REJECTED", reason: "INVALID_LAMPORTS" };
  if (!Number.isInteger(input.computeUnitLimit) || input.computeUnitLimit <= 0) return { status: "REJECTED", reason: "INVALID_COMPUTE_LIMIT" };
  if (!Number.isInteger(input.priorityFeeMicroLamports) || input.priorityFeeMicroLamports < 0) return { status: "REJECTED", reason: "INVALID_PRIORITY_FEE" };
  return { ...input, cluster: input.cluster, status: "UNSIGNED_PLAN", signed: false, broadcasted: false } as UnsignedSolanaPlan;
}

export function authorizeSolanaExecution(notional: string, policy: GuardedExecutionPolicy) {
  return authorizeGuardedExecution(notional, policy);
}

function isBase58Address(value: string) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
}
