import { loadRootConfig } from "@lattice/config";
import { scoreNftGems, scoreTokenGems } from "@lattice/domain";
import { createDatabase, PostgresGemRepository } from "@lattice/database";

const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresGemRepository(database.db);
const asOf = new Date().toISOString();
const snapshot = {
  schemaVersion: 1 as const,
  asOf,
  tokenGems: scoreTokenGems([{ asset: "NOVA", trendScore: 90, activityScore: 80, liquidityScore: 70, propagation: true, riskApproved: true, evidenceEventIds: ["gem-token-1"] }, { asset: "RISK", trendScore: 100, activityScore: 90, liquidityScore: 80, propagation: true, riskApproved: false, evidenceEventIds: ["gem-token-2"] }]),
  nftGems: scoreNftGems([{ collection: "CHROMA", salesMomentum: 90, holderGrowth: 80, liquidityScore: 70, concentrationRisk: 10, riskApproved: true, evidenceEventIds: ["gem-nft-1"] }]),
};
const inserted = await repository.saveSnapshot(snapshot);
console.log(JSON.stringify({ inserted, snapshot }, null, 2));
await database.close();
