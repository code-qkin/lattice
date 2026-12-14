import { evmProviderProfile, loadRootConfig, solanaProviderProfile } from "@lattice/config";
import { eventEnvelopeSchema } from "@lattice/contracts";
import { NatsJetStreamEventBus } from "@lattice/event-bus";
import { createLogger } from "@lattice/observability";
import {
  ContinuousEventRacer,
  ProviderHealthTracker,
  type ProviderEventFeed,
} from "@lattice/provider-router";
import { Redis } from "ioredis";
import { createBaseNewHeadsFeed } from "./base-feed.js";
import { createBaseLiquidityFeed } from "./base-liquidity-feed.js";
import { RedisProviderHealthPublisher } from "./redis-provider-health.js";
import { createSolanaSlotFeed } from "./solana-feed.js";
import { publishWithAbort, runFeedGroups } from "./orchestration.js";
import { ProofRunGuard } from "./proof-run.js";
import { createSolanaJupiterV6Feed } from "./solana-jupiter-feed.js";

const config = loadRootConfig();
const logger = createLogger("ingestor", config.LOG_LEVEL);

if (!config.BASE_WS_ENABLED && !config.SOLANA_WS_ENABLED) {
  logger.warn("Chain ingestion is disabled; no external feed will be started");
  process.exit(0);
}

const bus = await NatsJetStreamEventBus.connect(
  config.NATS_URL,
  config.EVENT_STREAM,
  config.EVENT_SUBJECT,
  "lattice-chain-ingestor",
);
const health = new ProviderHealthTracker();
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 3 });
const healthPublisher = new RedisProviderHealthPublisher(redis);
const groups: Array<{ label: string; chainId: string; feeds: ProviderEventFeed[] }> = [];
const chainIdByProvider = new Map<string, string>();
const runtimeProviderProfiles: string[] = [];

if (config.BASE_WS_ENABLED) {
  const endpoints = [
    { providerId: config.BASE_WS_PROVIDER_ID, url: config.BASE_WS_URL },
    ...(config.BASE_WS_SECONDARY_ENABLED
      ? [{ providerId: config.BASE_WS_SECONDARY_PROVIDER_ID, url: config.BASE_WS_SECONDARY_URL }]
      : []),
  ];
  for (const endpoint of endpoints) {
    chainIdByProvider.set(endpoint.providerId, "8453");
    runtimeProviderProfiles.push(evmProviderProfile(endpoint.providerId, endpoint.url));
  }
  groups.push({
    label: "Base",
    chainId: "8453",
    feeds: endpoints.map((endpoint) => createBaseNewHeadsFeed(config, health, endpoint).feed),
  });
  if (config.BASE_LIQUIDITY_WS_ENABLED) {
    const liquidityProviderId = `${config.BASE_WS_PROVIDER_ID}-liquidity`;
    chainIdByProvider.set(liquidityProviderId, "8453");
    runtimeProviderProfiles.push(evmProviderProfile(liquidityProviderId, config.BASE_WS_URL));
    groups.push({
      label: "Base liquidity",
      chainId: "8453",
      feeds: [
        createBaseLiquidityFeed(
          config,
          {
            providerId: liquidityProviderId,
            url: config.BASE_WS_URL,
            poolAddresses: config.BASE_LIQUIDITY_POOL_ADDRESSES,
          },
          health,
        ).feed,
      ],
    });
  }
}

if (config.SOLANA_WS_ENABLED) {
  const secondaryEndpoints = [];
  if (config.SOLANA_WS_SECONDARY_ENABLED) {
    const rpcUrl = config.SOLANA_RPC_SECONDARY_URL;
    const websocketUrl = config.SOLANA_WS_SECONDARY_URL;
    if (!rpcUrl || !websocketUrl) {
      throw new Error("Secondary Solana RPC and WebSocket URLs are required when enabled");
    }
    secondaryEndpoints.push({
      providerId: config.SOLANA_WS_SECONDARY_PROVIDER_ID,
      rpcUrl,
      websocketUrl,
    });
  }
  const endpoints = [
    {
      providerId: config.SOLANA_WS_PROVIDER_ID,
      rpcUrl: config.SOLANA_RPC_URL,
      websocketUrl: config.SOLANA_WS_URL,
    },
    ...secondaryEndpoints,
  ];
  for (const endpoint of endpoints) {
    chainIdByProvider.set(endpoint.providerId, config.SOLANA_CHAIN_ID);
    runtimeProviderProfiles.push(
      solanaProviderProfile(endpoint.providerId, endpoint.websocketUrl, endpoint.rpcUrl),
    );
  }
  groups.push({
    label: "Solana",
    chainId: config.SOLANA_CHAIN_ID,
    feeds: endpoints.map((endpoint) =>
      config.SOLANA_FEED_KIND === "JUPITER_V6"
        ? createSolanaJupiterV6Feed(config, health, endpoint).feed
        : createSolanaSlotFeed(config, health, endpoint).feed,
    ),
  });
}

const controller = new AbortController();
const proofRunGuard = new ProofRunGuard(config.PROOF_RUN_MAX_EVENTS);
const proofRunTimer = config.PROOF_RUN_ENABLED
  ? setTimeout(
      () => controller.abort(new Error("proof-run duration cap reached")),
      config.PROOF_RUN_MAX_DURATION_MS,
    )
  : undefined;
const publishHealth = async () => {
  await Promise.all(
    health.list().map((snapshot) => {
      const chainId = chainIdByProvider.get(snapshot.providerId);
      if (!chainId) throw new Error(`Missing chain ID for provider ${snapshot.providerId}`);
      return healthPublisher.publish(snapshot, chainId);
    }),
  );
};
const healthTimer = setInterval(() => {
  void publishHealth().catch((error: unknown) =>
    logger.error({ error }, "Provider health publish failed"),
  );
}, 2_000);

const shutdown = () => controller.abort(new Error("shutdown"));
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

try {
  const allowedProfiles = [...config.PROOF_RUN_ALLOWED_PROVIDER_PROFILES].sort();
  if (JSON.stringify([...runtimeProviderProfiles].sort()) !== JSON.stringify(allowedProfiles)) {
    throw new Error("Runtime provider profiles do not match the validated proof-run allowlist");
  }
  logger.info(
    {
      groups: groups.map((group) => ({
        label: group.label,
        chainId: group.chainId,
        providerIds: group.feeds.map((feed) => feed.descriptor.id),
      })),
    },
    "Chain feed races starting",
  );
  await publishHealth();
  await runFeedGroups(
    groups.map((group) => () => runFeedRace(group)),
    controller,
  );
} catch (error) {
  if (!isProofRunLimit(controller.signal.reason)) throw error;
  logger.info({ reason: controller.signal.reason.message }, "Bounded proof run completed");
} finally {
  if (!controller.signal.aborted) controller.abort(new Error("ingestor shutdown"));
  if (proofRunTimer) clearTimeout(proofRunTimer);
  clearInterval(healthTimer);
  await publishHealth().catch(() => undefined);
  await redis.quit();
  await bus.close();
}

async function runFeedRace(group: { label: string; feeds: ProviderEventFeed[] }) {
  const racer = new ContinuousEventRacer();
  for await (const winner of racer.race(group.feeds, controller.signal)) {
    const parsed = eventEnvelopeSchema.safeParse(winner.event);
    if (!parsed.success) continue;
    const decision = proofRunGuard.recordEvent();
    if (!decision.accepted) break;
    await publishWithAbort(
      () => bus.publish(parsed.data),
      controller.signal,
      Math.min(10_000, config.PROOF_RUN_MAX_DURATION_MS),
    );
    if (decision.shouldStop) controller.abort(new Error("proof-run event cap reached"));
    logger.info(
      {
        eventId: parsed.data.eventId,
        ecosystem: parsed.data.ecosystem,
        winnerProviderId: winner.winnerProviderId,
      },
      `${group.label} event published`,
    );
  }
}

function isProofRunLimit(reason: unknown): reason is Error {
  return (
    reason instanceof Error &&
    (reason.message === "proof-run duration cap reached" ||
      reason.message === "proof-run event cap reached")
  );
}
