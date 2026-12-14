import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresTestnetExecutionAuditRepository } from "@lattice/database";
import { authorizeGuardedExecution, buildUnsignedEvmPlan } from "@lattice/domain";

const from = "0xaE4B6230E0864353a8d19aF12d0A215AAA8a6D0b";
const to = "0x0000000000000000000000000000000000000002";
const rpc = async (method: string, params: unknown[]) => (await fetch("https://sepolia.base.org", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json() as { result?: string };
const balance = await rpc("eth_getBalance", [from, "latest"]);
const gas = await rpc("eth_estimateGas", [{ from, to, value: "0x1" }]);
const plan = buildUnsignedEvmPlan({ chainId: "84532", to, value: "1", gasLimit: Number.parseInt(gas.result ?? "0x5208", 16) });
const guards = authorizeGuardedExecution("1", { environment: "RESEARCH", executionEnabled: false, signerReady: false, killSwitch: false, maxNotional: "10" });
const record = { auditId: "audit-base-sepolia-preflight-001", route: "base-sepolia", from, balanceWei: balance.result ?? null, estimatedGas: gas.result ?? null, plan, guards, signed: false, broadcasted: false };
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresTestnetExecutionAuditRepository(database.db);
const inserted = await repository.save(record.auditId, record);
console.log(JSON.stringify({ inserted, record }, null, 2));
await database.close();
