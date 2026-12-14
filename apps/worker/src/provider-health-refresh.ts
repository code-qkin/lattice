import { loadRootConfig } from "@lattice/config";
import { Redis } from "ioredis";
import { ProviderHealthTracker, ContinuousEventRacer } from "@lattice/provider-router";
import { createConfiguredEvmFeeds } from "./configured-evm-feeds.js";
import { publishProviderHealth } from "./redis-provider-health.js";

const config = loadRootConfig();
const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: 3 });
const health = new ProviderHealthTracker();
const feeds = createConfiguredEvmFeeds(config, health);
const abort = new AbortController();
const timeout = setTimeout(() => abort.abort(), 12_000);

try {
  let observed = 0;
  for await (const _winner of new ContinuousEventRacer().race(feeds, abort.signal)) {
    observed += 1;
    if (observed >= 2) abort.abort();
  }
  for (const snapshot of health.list()) {
    const chainId = snapshot.providerId.startsWith("arc-") ? "5042002" : snapshot.providerId.startsWith("robinhood-") ? "46630" : "8453";
    await publishProviderHealth(redis, snapshot, chainId, 60);
  }
  console.log(JSON.stringify({ ok: true, mode: "READ_ONLY_HEALTH_REFRESH", observed, health: health.list() }));
} finally {
  clearTimeout(timeout);
  await redis.quit();
}
