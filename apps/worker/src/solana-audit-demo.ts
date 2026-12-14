import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresTestnetExecutionAuditRepository } from "@lattice/database";
import { buildUnsignedSolanaPlan, simulateSolanaSubmission } from "@lattice/domain";

const plan = buildUnsignedSolanaPlan({
  cluster: "devnet",
  payer: "Hq3LA9MLcbfn9qkTJFnS6Zv6x49u2o3PQfAXawWXJapv",
  destination: "9G2kRHjmUgsQ4zCCN5rmrWvwRwq1FFnxTZg2h5Eg6wFp",
  lamports: "1",
  computeUnitLimit: 200_000,
  priorityFeeMicroLamports: 1_000,
  route: "JITO",
});
if (plan.status !== "UNSIGNED_PLAN") throw new Error(`Unable to build Solana plan: ${plan.reason}`);

const simulation = simulateSolanaSubmission({
  plan,
  funded: true,
  routes: [
    { route: "JITO", available: false, latencyMs: 80 },
    { route: "PROVIDER", available: true, latencyMs: 120 },
    { route: "RPC", available: true, latencyMs: 300 },
  ],
});
const result = {
  auditId: "audit-solana-devnet-route-001",
  ecosystem: "SOLANA",
  cluster: plan.cluster,
  plan,
  simulation,
  signed: false,
  broadcasted: false,
  createdAt: new Date().toISOString(),
};
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresTestnetExecutionAuditRepository(database.db);
const persisted = await repository.save(result.auditId, result);
console.log(JSON.stringify({ ...result, persisted }, null, 2));
await database.close();
