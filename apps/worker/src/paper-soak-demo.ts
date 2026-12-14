import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresSystemHealthRepository } from "@lattice/database";
import { PaperTradingSession } from "@lattice/domain";

const cycles = 100;
const policy = { maxNotional: "3000", maxOpenPositions: 5 };
let applied = 0;
let rejected = 0;
let recovered = 0;

for (let cycle = 1; cycle <= cycles; cycle += 1) {
  const session = new PaperTradingSession({ cash: "10000", positions: {} }, policy);

  const buy = session.execute(
    {
      intentId: `soak:${cycle}:buy`,
      market: "BASE/ETH",
      side: "BUY",
      quantity: "1",
      referencePrice: "1000",
      maxSlippageBps: 100,
    },
    { bid: "999", ask: "1000", feeBps: 0 },
  );

  const beforeFailures = session.snapshot();
  const slippageFailure = session.execute(
    {
      intentId: `soak:${cycle}:slippage`,
      market: "BASE/ETH",
      side: "BUY",
      quantity: "1",
      referencePrice: "1000",
      maxSlippageBps: 100,
    },
    { bid: "1199", ask: "1200", feeBps: 0 },
  );
  const riskFailure = session.execute(
    {
      intentId: `soak:${cycle}:risk`,
      market: "BASE/ETH",
      side: "BUY",
      quantity: "4",
      referencePrice: "1000",
      maxSlippageBps: 100,
    },
    { bid: "999", ask: "1000", feeBps: 0 },
  );
  const afterFailures = session.snapshot();

  const sell = session.execute(
    {
      intentId: `soak:${cycle}:sell`,
      market: "BASE/ETH",
      side: "SELL",
      quantity: "1",
      referencePrice: "1010",
      maxSlippageBps: 100,
    },
    { bid: "1010", ask: "1011", feeBps: 0 },
  );
  const final = session.snapshot();

  const failuresDidNotMutate = JSON.stringify(beforeFailures) === JSON.stringify(afterFailures);
  const cyclePassed =
    buy.status === "APPLIED" &&
    slippageFailure.status === "REJECTED" &&
    slippageFailure.reason === "SLIPPAGE_EXCEEDED" &&
    riskFailure.status === "REJECTED" &&
    riskFailure.reason === "NOTIONAL_LIMIT" &&
    failuresDidNotMutate &&
    sell.status === "APPLIED" &&
    final.cash === "10010" &&
    final.positions["BASE/ETH"] === "0";

  if (!cyclePassed) {
    throw new Error(`Paper soak failed during cycle ${cycle}`);
  }

  applied += 2;
  rejected += 2;
  recovered += 1;
}

const snapshot = {
  schemaVersion: 1 as const,
  asOf: new Date().toISOString(),
  status: "PASS" as const,
  cycles,
  operations: cycles * 4,
  applied,
  rejected,
  recovered,
  liveSubmissionAttempted: false as const,
};
const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresSystemHealthRepository(database.db);
const persisted = await repository.saveSnapshot(snapshot);
console.log(JSON.stringify({ ...snapshot, persisted }, null, 2));
await database.close();
