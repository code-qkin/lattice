import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresTestnetExecutionAuditRepository } from "@lattice/database";

const txHash = process.argv[2];
if (!/^0x[0-9a-fA-F]{64}$/.test(txHash ?? "")) throw new Error("Pass a 32-byte transaction hash");
const response = await fetch("https://sepolia.base.org", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }) });
const payload = await response.json() as { result?: { status: string; blockNumber: string; gasUsed: string; transactionHash: string } | null };
if (!payload.result || payload.result.status !== "0x1") throw new Error("Transaction is not confirmed successfully");
const config = loadRootConfig(); const database = createDatabase(config.DATABASE_URL); const repository = new PostgresTestnetExecutionAuditRepository(database.db);
const updated = await repository.update("audit-base-sepolia-preflight-001", { auditId: "audit-base-sepolia-preflight-001", status: "CONFIRMED", transactionHash: payload.result.transactionHash, blockNumber: payload.result.blockNumber, gasUsed: payload.result.gasUsed, chainId: "84532", route: "base-sepolia", signed: true, broadcasted: true });
console.log(JSON.stringify({ ok: updated, status: "CONFIRMED", transactionHash: payload.result.transactionHash, blockNumber: payload.result.blockNumber, gasUsed: payload.result.gasUsed }));
await database.close();
