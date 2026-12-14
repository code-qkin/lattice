import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresTestnetExecutionAuditRepository } from "@lattice/database";
import { buildUnsignedEvmPlan } from "@lattice/domain";

const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresTestnetExecutionAuditRepository(database.db);
const plan = buildUnsignedEvmPlan({ chainId: "84532", to: "0x0000000000000000000000000000000000000002", value: "1", gasLimit: 21225 });
const result = await repository.save("audit-base-sepolia-demo-002", { auditId: "audit-base-sepolia-demo-002", route: "base-sepolia", plan, balanceWei: "0x2b762c2d1ea86e6", estimatedGas: "0x52e9", signed: false, broadcasted: false });
console.log(JSON.stringify({ inserted: result, latest: await repository.latest() }, null, 2));
await database.close();
