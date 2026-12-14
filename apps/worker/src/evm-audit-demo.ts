import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresTestnetExecutionAuditRepository } from "@lattice/database";
import { buildGuardedEvmPreflight, buildUnsignedEvmPlan, simulateEvmSubmission, summarizeEvmRoutes } from "@lattice/domain";

const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21_225 });
if (plan.status !== "UNSIGNED_PLAN") throw new Error(`Unable to build EVM plan: ${plan.reason}`);
const preflight = buildGuardedEvmPreflight({
  notional: plan.value,
  maxNotional: "1000000000000000",
  gasLimit: plan.gasLimit,
  maxFeePerGasWei: "1000000000",
  maxPriorityFeePerGasWei: "100000000",
  maxFeeBudgetWei: "30000000000000",
});
const simulation = simulateEvmSubmission({
  plan,
  funded: true,
  preferredRoute: "PRIVATE",
  routes: [
    { route: "PRIVATE", available: false, latencyMs: 90 },
    { route: "RELAY", available: true, latencyMs: 140 },
    { route: "RPC", available: true, latencyMs: 300 },
  ],
});
const routeHealth = summarizeEvmRoutes([
  { route: "PRIVATE", available: false, latencyMs: 90 },
  { route: "RELAY", available: true, latencyMs: 140 },
  { route: "RPC", available: true, latencyMs: 300 },
]);
const result = {
  auditId: "audit-evm-base-sepolia-route-003",
  ecosystem: "EVM",
  chainId: plan.chainId,
  route: "base-sepolia",
  plan,
  preflight,
  simulation,
  routeHealth,
  signed: false,
  broadcasted: false,
  createdAt: new Date().toISOString(),
};
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresTestnetExecutionAuditRepository(database.db);
const persisted = await repository.save(result.auditId, result);
console.log(JSON.stringify({ ...result, persisted }, null, 2));
await database.close();
