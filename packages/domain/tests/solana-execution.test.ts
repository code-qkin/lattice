import { describe, expect, it } from "vitest";
import { authorizeSolanaExecution, buildUnsignedSolanaPlan, simulateSolanaSubmission } from "../src/index.js";

const valid = {
  cluster: "devnet",
  payer: "Hq3LA9MLcbfn9qkTJFnS6Zv6x49u2o3PQfAXawWXJapv",
  destination: "9G2kRHjmUgsQ4zCCN5rmrWvwRwq1FFnxTZg2h5Eg6wFp",
  lamports: "1",
  computeUnitLimit: 200_000,
  priorityFeeMicroLamports: 1_000,
  route: "JITO" as const,
};

describe("Solana guarded execution", () => {
  it("builds an unsigned devnet plan with a priority fee", () => {
    expect(buildUnsignedSolanaPlan(valid)).toMatchObject({ status: "UNSIGNED_PLAN", cluster: "devnet", route: "JITO", signed: false, broadcasted: false });
  });
  it("rejects mainnet and malformed priority fees", () => {
    expect(buildUnsignedSolanaPlan({ ...valid, cluster: "mainnet-beta" })).toMatchObject({ status: "REJECTED", reason: "TESTNET_CLUSTER_REQUIRED" });
    expect(buildUnsignedSolanaPlan({ ...valid, priorityFeeMicroLamports: -1 })).toMatchObject({ status: "REJECTED", reason: "INVALID_PRIORITY_FEE" });
  });
  it("keeps live execution blocked by the shared guard", () => {
    expect(authorizeSolanaExecution("1", { environment: "RESEARCH", executionEnabled: false, signerReady: false, killSwitch: false, maxNotional: "10" })).toMatchObject({ status: "REJECTED", reason: "TESTNET_ONLY" });
  });
  it("falls back across Solana routes without broadcasting", () => {
    const plan = buildUnsignedSolanaPlan(valid);
    expect(plan.status).toBe("UNSIGNED_PLAN");
    if (plan.status !== "UNSIGNED_PLAN") return;
    expect(simulateSolanaSubmission({ plan, funded: true, routes: [{ route: "JITO", available: false, latencyMs: 80 }, { route: "PROVIDER", available: true, latencyMs: 120 }, { route: "RPC", available: true, latencyMs: 300 }] })).toMatchObject({ status: "SIMULATED", route: "PROVIDER", routeSelection: "FALLBACK", broadcasted: false, signature: null });
    expect(simulateSolanaSubmission({ plan, funded: false, routes: [] })).toMatchObject({ status: "REJECTED", reason: "WALLET_NOT_FUNDED", broadcasted: false });
  });
});
