import { loadRootConfig } from "@lattice/config";
import {
  aggregateLiquidityActivity,
  identifyLiquidityActivityOpportunities,
  scoreLiquidityQuality,
} from "@lattice/domain";
import { createDatabase, PostgresLiquidityOpportunityRepository } from "@lattice/database";

const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresLiquidityOpportunityRepository(database.db);
const now = new Date().toISOString();
const events = [
  {
    eventId: "replay-liquidity-add-1", chainId: "8453", ecosystem: "EVM" as const,
    eventType: "LIQUIDITY_ADDED" as const, source: "replay-fixture", receivedAt: now,
    chainTimestamp: now, payload: { schemaVersion: 1, protocolFamily: "UNISWAP_V3", poolAddress: "0x1111111111111111111111111111111111111111", owner: "0x2222222222222222222222222222222222222222", tickLower: -60, tickUpper: 60, liquidityDelta: "25" }, version: 1 as const,
  },
];
const activities = aggregateLiquidityActivity(events);
const snapshot = { schemaVersion: 1 as const, asOf: now, opportunities: identifyLiquidityActivityOpportunities(activities), quality: scoreLiquidityQuality(activities) };
const inserted = await repository.saveSnapshot(snapshot as Parameters<typeof repository.saveSnapshot>[0]);
console.log(JSON.stringify({ inserted, snapshot }, null, 2));
await database.close();
