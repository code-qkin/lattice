import type { Redis } from "ioredis";
import type { ProviderHealthRecord, ProviderHealthRepository } from "./server.js";

const PROVIDER_INDEX_KEY = "lattice:provider-health:index";
const providerKey = (providerId: string) => `lattice:provider-health:${providerId}`;

type ProviderMetadata = Pick<ProviderHealthRecord, "providerId" | "chainId" | "ecosystem">;

export class RedisProviderHealthRepository implements ProviderHealthRepository {
  constructor(private readonly redis: Redis) {}

  async listProviderHealth(): Promise<ProviderHealthRecord[]> {
    const entries = Object.entries(await this.redis.hgetall(PROVIDER_INDEX_KEY));
    if (entries.length === 0) return [];
    const values = await this.redis.mget(entries.map(([providerId]) => providerKey(providerId)));
    return entries.map(([providerId, rawMetadata], index) => {
      const metadata = JSON.parse(rawMetadata) as ProviderMetadata;
      const rawSnapshot = values[index];
      if (rawSnapshot) return JSON.parse(rawSnapshot) as ProviderHealthRecord;
      return {
        ...metadata,
        providerId,
        latencyEwmaMs: 0,
        successes: 0,
        failures: 0,
        consecutiveFailures: 0,
        headLag: 0,
        wsConnected: false,
        status: "stale",
        score: 0,
        observedAt: new Date(0).toISOString(),
      };
    });
  }
}
