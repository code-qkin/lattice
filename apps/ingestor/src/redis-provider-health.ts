import type { ProviderHealth } from "@lattice/provider-router";
import type { Redis } from "ioredis";

const PROVIDER_INDEX_KEY = "lattice:provider-health:index";
const providerKey = (providerId: string) => `lattice:provider-health:${providerId}`;

export interface ProviderHealthSnapshot extends ProviderHealth {
  chainId: string;
  observedAt: string;
}

export class RedisProviderHealthPublisher {
  constructor(
    private readonly redis: Redis,
    private readonly ttlSeconds = 15,
  ) {}

  async publish(health: ProviderHealth, chainId: string): Promise<void> {
    const snapshot: ProviderHealthSnapshot = {
      ...health,
      chainId,
      observedAt: new Date().toISOString(),
    };
    const metadata = JSON.stringify({
      providerId: health.providerId,
      ecosystem: health.ecosystem,
      chainId,
    });
    await this.redis
      .multi()
      .hset(PROVIDER_INDEX_KEY, health.providerId, metadata)
      .set(providerKey(health.providerId), JSON.stringify(snapshot), "EX", this.ttlSeconds)
      .exec();
  }
}
