import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresPaperPerformanceRepository } from "@lattice/database";
import { PaperTradingSession, runPaperReplay } from "@lattice/domain";

const policy = { maxNotional: "3000", maxOpenPositions: 5 };
const batches = [
  { id: "m8-batch-001", quantity: "2", mark: "1100" },
  { id: "m8-batch-002", quantity: "1", mark: "1050" },
];
const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresPaperPerformanceRepository(database.db);
const persisted: Array<{ batchId: string; inserted: boolean; netChange: string }> = [];

for (const batch of batches) {
  const session = new PaperTradingSession({ cash: "10000", positions: {} }, policy);
  const replay = runPaperReplay(session, "10000", [
    {
      asOf: `2026-09-12T${batch.id.endsWith("001") ? "11:00:00" : "11:10:00"}Z`,
      signals: [{ intentId: `paper:${batch.id}:nova`, market: "BASE/ETH", side: "BUY" as const, quantity: batch.quantity, referencePrice: "1000", maxSlippageBps: 100 }],
      quotes: { "BASE/ETH": { bid: "999", ask: "1000", feeBps: 30 } },
      marks: { "BASE/ETH": "1000" },
    },
    {
      asOf: `2026-09-12T${batch.id.endsWith("001") ? "11:01:00" : "11:11:00"}Z`,
      signals: [], quotes: {}, marks: { "BASE/ETH": batch.mark },
    },
  ], policy);
  const candidates = replay.steps.flatMap((step) => step.trades);
  const inserted = await repository.saveSnapshot({ asOf: replay.steps.at(-1)!.asOf, batchId: batch.id, candidates, ...replay.summary });
  persisted.push({ batchId: batch.id, inserted, netChange: replay.summary.netChange });
}
console.log(JSON.stringify({ persisted }, null, 2));
await database.close();
