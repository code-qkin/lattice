import type { DeduplicationStore } from "@lattice/domain";
import type { Redis } from "ioredis";

export class RedisDeduplicationStore implements DeduplicationStore {
  constructor(private readonly redis: Redis) {}

  async claim(eventId: string, ttlSeconds: number): Promise<boolean> {
    const result = await this.redis.set(`lattice:event:${eventId}`, "1", "EX", ttlSeconds, "NX");
    return result === "OK";
  }

  async release(eventId: string): Promise<void> {
    await this.redis.del(`lattice:event:${eventId}`);
  }
}
