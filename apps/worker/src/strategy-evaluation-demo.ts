import { PaperTradingSession, runPaperReplay, trendFollowV1 } from "@lattice/domain";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresPaperPerformanceRepository } from "@lattice/database";

const candidates = [
  { activityKey: "NOVA", status: "CANDIDATE" as const, score: 90 },
  { activityKey: "LOW-SCORE", status: "CANDIDATE" as const, score: 61 },
  { activityKey: "REJECTED", status: "REJECTED" as const, score: 95 },
];
const signals = trendFollowV1.buildSignals(candidates, { NOVA: "BASE/ETH", "LOW-SCORE": "BASE/ETH" }, { "BASE/ETH": "1000" });
const session = new PaperTradingSession({ cash: "10000", positions: {} }, { maxNotional: "3000", maxOpenPositions: 5 });
const replay = runPaperReplay(session, "10000", [{ asOf: "2026-09-12T12:00:00Z", signals, quotes: { "BASE/ETH": { bid: "999", ask: "1000", feeBps: 30 } }, marks: { "BASE/ETH": "1050" } }], { maxNotional: "3000", maxOpenPositions: 5 });
const gate = replay.summary.netChange.startsWith("-") ? "FAIL" : "PASS";
const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresPaperPerformanceRepository(database.db);
const inserted = await repository.saveSnapshot({
  asOf: "2026-09-12T12:00:00Z",
  strategyId: trendFollowV1.id,
  strategyVersion: 1,
  enabled: trendFollowV1.enabled,
  signalCount: signals.length,
  gate,
  candidates: replay.steps[0]?.trades ?? [],
  ...replay.summary,
});
console.log(JSON.stringify({ inserted, strategy: trendFollowV1.id, enabled: trendFollowV1.enabled, signalCount: signals.length, trades: replay.steps[0]?.trades, summary: replay.summary, gate }, null, 2));
await database.close();
