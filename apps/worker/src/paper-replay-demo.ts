import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresPaperPerformanceRepository } from "@lattice/database";
import { PaperTradingSession } from "@lattice/domain";
import { runAndPersistPaperReplay } from "./replay-activity.js";

const policy = { maxNotional: "3000", maxOpenPositions: 5 };
const session = new PaperTradingSession({ cash: "10000", positions: {} }, policy);
const steps = [
  {
    asOf: "2026-09-12T10:00:00Z",
    signals: [{ intentId: "paper:replay-nova", market: "BASE/ETH", side: "BUY" as const, quantity: "2", referencePrice: "1000", maxSlippageBps: 100 }],
    quotes: { "BASE/ETH": { bid: "999", ask: "1000", feeBps: 30 } },
    marks: { "BASE/ETH": "1000" },
  },
  {
    asOf: "2026-09-12T10:01:00Z",
    signals: [],
    quotes: {},
    marks: { "BASE/ETH": "1100" },
  },
];

const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresPaperPerformanceRepository(database.db);
const result = await runAndPersistPaperReplay(session, "10000", steps, policy, repository);
console.log(JSON.stringify({ inserted: result.inserted, summary: result.replay.summary, steps: result.replay.steps.length }, null, 2));
await database.close();
