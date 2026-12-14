import type { ProviderHealth } from "@lattice/provider-router";
import type { Redis } from "ioredis";

const indexKey = "lattice:provider-health:index";
const snapshotKey = (providerId: string) => `lattice:provider-health:${providerId}`;

export async function publishProviderHealth(redis: Redis, health: ProviderHealth, chainId: string, ttlSeconds = 15): Promise<void> {
  const snapshot = { ...health, chainId, observedAt: new Date().toISOString() };
  await redis.multi()
    .hset(indexKey, health.providerId, JSON.stringify({ providerId: health.providerId, ecosystem: health.ecosystem, chainId }))
    .set(snapshotKey(health.providerId), JSON.stringify(snapshot), "EX", ttlSeconds)
    .exec();
}
