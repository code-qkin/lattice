import { describe, expect, it } from "vitest";
import {
  authorizeSolanaExecution,
  buildUnsignedSolanaPlan,
  selectSolanaRoute,
  simulateSolanaSubmission,
} from "@lattice/domain";

const input = {
  cluster: "devnet",
  payer: "Hq3LA9MLcbfn9qkTJFnS6Zv6x49u2o3PQfAXawWXJapv",
  destination: "9G2kRHjmUgsQ4zCCN5rmrWvwRwq1FFnxTZg2h5Eg6wFp",
  lamports: "1",
  computeUnitLimit: 200_000,
  priorityFeeMicroLamports: 1_000,
  route: "JITO" as const,
};

describe("M8 Solana execution acceptance", () => {
  it("covers plan, route fallback, simulation, and guard invariants", () => {
    const plan = buildUnsignedSolanaPlan(input);
    expect(plan.status).toBe("UNSIGNED_PLAN");
    if (plan.status !== "UNSIGNED_PLAN") return;

    expect(selectSolanaRoute("JITO", [
      { route: "JITO", available: false, latencyMs: 80 },
      { route: "PROVIDER", available: true, latencyMs: 120 },
      { route: "RPC", available: true, latencyMs: 300 },
    ])).toMatchObject({ status: "FALLBACK", route: "PROVIDER" });
    expect(simulateSolanaSubmission({
      plan,
      funded: true,
      routes: [{ route: "JITO", available: false, latencyMs: 80 }, { route: "PROVIDER", available: true, latencyMs: 120 }],
    })).toMatchObject({ status: "SIMULATED", broadcasted: false, signature: null });
    expect(authorizeSolanaExecution("1", {
      environment: "RESEARCH",
      executionEnabled: false,
      signerReady: false,
      killSwitch: false,
      maxNotional: "10",
    })).toMatchObject({ status: "REJECTED", reason: "TESTNET_ONLY" });
  });

  it("rejects unsafe mainnet, unfunded, and route-less paths", () => {
    expect(buildUnsignedSolanaPlan({ ...input, cluster: "mainnet-beta" })).toMatchObject({ status: "REJECTED", reason: "TESTNET_CLUSTER_REQUIRED" });
    const plan = buildUnsignedSolanaPlan(input);
    if (plan.status !== "UNSIGNED_PLAN") return;
    expect(simulateSolanaSubmission({ plan, funded: false, routes: [] })).toMatchObject({ status: "REJECTED", reason: "WALLET_NOT_FUNDED", broadcasted: false });
    expect(simulateSolanaSubmission({ plan, funded: true, routes: [] })).toMatchObject({ status: "REJECTED", reason: "NO_SOLANA_ROUTE", broadcasted: false });
  });
});
