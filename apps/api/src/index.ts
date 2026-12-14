import { loadRootConfig } from "@lattice/config";
import {
  createDatabase,
  PostgresActivityDecisionRepository,
  PostgresActivityFeatureRepository,
  PostgresDashboardRepository,
  PostgresOpportunityRankingRepository,
  PostgresLiquidityOpportunityRepository,
  PostgresPaperPortfolioRepository,
  PostgresPaperPerformanceRepository,
  PostgresPropagationRepository,
  PostgresWalletScoreRepository,
  PostgresGemRepository,
  PostgresWalletRotationRepository,
  PostgresResearchRepository,
  PostgresTestnetExecutionAuditRepository,
  PostgresManagedWalletRepository,
  PostgresSystemHealthRepository,
  PostgresTrendSignalRepository,
} from "@lattice/database";
import { NatsJetStreamEventBus } from "@lattice/event-bus";
import { Redis } from "ioredis";
import { RedisProviderHealthRepository } from "./redis-provider-health.js";
import { buildServer } from "./server.js";

const config = loadRootConfig();
const eventBus = await NatsJetStreamEventBus.connect(
  config.NATS_URL,
  config.EVENT_STREAM,
  config.EVENT_SUBJECT,
  "lattice-api",
);
const database = createDatabase(config.DATABASE_URL);
const dashboardRepository = new PostgresDashboardRepository(database.pool);
const activityFeatureRepository = new PostgresActivityFeatureRepository(database.db);
const activityDecisionRepository = new PostgresActivityDecisionRepository(database.db);
const trendSignalRepository = new PostgresTrendSignalRepository(database.db);
const opportunityRankingRepository = new PostgresOpportunityRankingRepository(database.db);
const liquidityOpportunityRepository = new PostgresLiquidityOpportunityRepository(database.db);
const paperPortfolioRepository = new PostgresPaperPortfolioRepository(database.db);
const paperPerformanceRepository = new PostgresPaperPerformanceRepository(database.db);
const propagationRepository = new PostgresPropagationRepository(database.db);
const walletScoreRepository = new PostgresWalletScoreRepository(database.db);
const gemRepository = new PostgresGemRepository(database.db);
const walletRotationRepository = new PostgresWalletRotationRepository(database.db);
const researchRepository = new PostgresResearchRepository(database.db);
const testnetExecutionAuditRepository = new PostgresTestnetExecutionAuditRepository(database.db);
const managedWalletRepository = new PostgresManagedWalletRepository(database.db);
const systemHealthRepository = new PostgresSystemHealthRepository(database.db);
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 3 });
const providerHealthRepository = new RedisProviderHealthRepository(redis);
const app = buildServer(
  eventBus,
  config.LOG_LEVEL,
  dashboardRepository,
  providerHealthRepository,
  {
    mode: config.RUNTIME_MODE,
    proofRunEnabled: config.PROOF_RUN_ENABLED,
    feedsEnabled: config.BASE_WS_ENABLED || config.SOLANA_WS_ENABLED,
    executionEnabled: false,
  },
  activityFeatureRepository,
  activityDecisionRepository,
  trendSignalRepository,
  opportunityRankingRepository,
  liquidityOpportunityRepository,
  paperPortfolioRepository,
  paperPerformanceRepository,
  propagationRepository,
  walletScoreRepository,
  gemRepository,
  walletRotationRepository,
  researchRepository,
  testnetExecutionAuditRepository,
  managedWalletRepository,
  systemHealthRepository,
);

const shutdown = async () => {
  await app.close();
  await eventBus.close();
  await database.close();
  await redis.quit();
  process.exit(0);
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

await app.listen({ host: config.API_HOST, port: config.API_PORT });
