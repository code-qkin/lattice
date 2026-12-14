import { loadRootConfig } from "@lattice/config";
import {
  createDatabase,
  PostgresActivityDecisionRepository,
  PostgresActivityFeatureRepository,
  PostgresEventRepository,
  PostgresEvmPoolRegistry,
  PostgresReplaySwapReader,
  PostgresTrendSignalRepository,
  PostgresOpportunityRankingRepository,
  PostgresReplayLiquidityReader,
  PostgresLiquidityOpportunityRepository,
  PostgresWalletRotationRepository,
} from "@lattice/database";
import {
  EventProcessor,
  EvmPoolRegistryProjector,
  ReplayActivitySnapshotJob,
} from "@lattice/domain";
import { NatsJetStreamEventBus } from "@lattice/event-bus";
import { createLogger, createMetrics } from "@lattice/observability";
import { Redis } from "ioredis";
import { RedisDeduplicationStore } from "./redis-deduplication.js";
import { ContinuousEventRacer, ProviderHealthTracker } from "@lattice/provider-router";
import { createConfiguredEvmFeeds } from "./configured-evm-feeds.js";
import { publishProviderHealth } from "./redis-provider-health.js";
import {
  runReplayActivityAfterProcessedSwap,
  runReplayDecisionAfterActivity,
  runReplayTrendAfterActivity,
  runReplayOpportunityAfterSignals,
  runReplayLiquidityAfterProcessedEvent,
  runReplayRotationsAfterProcessedSwap,
} from "./replay-activity.js";

const config = loadRootConfig();
const logger = createLogger("worker", config.LOG_LEVEL);
const metrics = createMetrics("worker");
const database = createDatabase(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 3 });
const eventBus = await NatsJetStreamEventBus.connect(
  config.NATS_URL,
  config.EVENT_STREAM,
  config.EVENT_SUBJECT,
  config.PROOF_RUN_ENABLED ? `${config.EVENT_CONSUMER}-proof-${process.pid}` : config.EVENT_CONSUMER,
  config.PROOF_RUN_ENABLED,
);

const processor = new EventProcessor(
  new RedisDeduplicationStore(redis),
  new PostgresEventRepository(database.db),
  {
    observe(event, result, elapsedSeconds) {
      metrics.eventsProcessed.inc({ event_type: event.eventType, result });
      metrics.processingLatency.observe({ event_type: event.eventType }, elapsedSeconds);
    },
  },
);
const poolRegistryProjector = new EvmPoolRegistryProjector(
  new PostgresEvmPoolRegistry(database.db),
);
const activityFeatureRepository = new PostgresActivityFeatureRepository(database.db);
const replayActivityJob = new ReplayActivitySnapshotJob(
  new PostgresReplaySwapReader(database.pool),
  activityFeatureRepository,
);
const activityDecisionRepository = new PostgresActivityDecisionRepository(database.db);
const trendSignalRepository = new PostgresTrendSignalRepository(database.db);
const opportunityRankingRepository = new PostgresOpportunityRankingRepository(database.db);
const liquidityOpportunityRepository = new PostgresLiquidityOpportunityRepository(database.db);
const walletRotationRepository = new PostgresWalletRotationRepository(database.db);
const replayRotationReader = new PostgresReplaySwapReader(database.pool);
const replayLiquidityReader = new PostgresReplayLiquidityReader(database.pool);
const replayDecisionPolicy = {
  windowSeconds: 60,
  minSwapCount: 2,
  maxRecencySeconds: 30,
} as const;

const unsubscribe = await eventBus.subscribe(async (event) => {
  try {
    const projectedEvent = await poolRegistryProjector.apply(event);
    const result = await processor.process(projectedEvent);
    await runReplayLiquidityAfterProcessedEvent(
      config.RUNTIME_MODE,
      projectedEvent,
      result,
      replayLiquidityReader,
      liquidityOpportunityRepository,
    );
    await runReplayRotationsAfterProcessedSwap(
      config.RUNTIME_MODE,
      projectedEvent,
      result,
      replayRotationReader,
      walletRotationRepository,
    );
    const previousActivity =
      config.RUNTIME_MODE === "REPLAY" && projectedEvent.eventType === "SWAP"
        ? await activityFeatureRepository.latestSnapshot()
        : null;
    const activityOutcome = await runReplayActivityAfterProcessedSwap(
      config.RUNTIME_MODE,
      projectedEvent,
      result,
      replayActivityJob,
    );
    const decisionOutcome = await runReplayDecisionAfterActivity(
      config.RUNTIME_MODE,
      activityOutcome,
      activityDecisionRepository,
      replayDecisionPolicy,
    );
    const trendOutcome = await runReplayTrendAfterActivity(
      config.RUNTIME_MODE,
      previousActivity,
      activityOutcome,
      trendSignalRepository,
    );
    await runReplayOpportunityAfterSignals(
      config.RUNTIME_MODE,
      activityOutcome,
      decisionOutcome,
      trendOutcome,
      opportunityRankingRepository,
    );
    logger.info(result, "event processed");
  } catch (error) {
    logger.error({ err: error, eventId: event.eventId }, "event processing failed");
    throw error;
  }
});

const proofRunAbort = new AbortController();
if (config.PROOF_RUN_ENABLED) {
  const proofHealth = new ProviderHealthTracker();
  const feeds = createConfiguredEvmFeeds(config, proofHealth);
  const deadline = setTimeout(() => proofRunAbort.abort(), config.PROOF_RUN_MAX_DURATION_MS);
  void (async () => {
    let published = 0;
    try {
      for await (const winner of new ContinuousEventRacer().race(feeds, proofRunAbort.signal)) {
        await eventBus.publish(winner.event);
        published += 1;
        if (published >= config.PROOF_RUN_MAX_EVENTS) proofRunAbort.abort();
      }
      logger.info({ published }, "bounded EVM proof run completed");
      for (const snapshot of proofHealth.list()) {
        const chainId = snapshot.providerId.startsWith("arc-") ? "5042002" : snapshot.providerId.startsWith("robinhood-") ? "46630" : "8453";
        await publishProviderHealth(redis, snapshot, chainId);
      }
    } catch (error) {
      logger.error({ err: error, published }, "bounded EVM proof run failed");
    } finally {
      clearTimeout(deadline);
    }
  })();
}

logger.info({ subject: config.EVENT_SUBJECT }, "worker ready");

const shutdown = async () => {
  proofRunAbort.abort();
  await unsubscribe();
  await eventBus.close();
  await redis.quit();
  await database.close();
  process.exit(0);
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
