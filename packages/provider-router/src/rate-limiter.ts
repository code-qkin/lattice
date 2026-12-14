export interface ProviderRateLimit {
  providerId: string;
  capacity: number;
  refillPerSecond: number;
}

interface BucketState extends ProviderRateLimit {
  tokens: number;
  lastRefillAt: number;
}

export class ProviderRateLimiter {
  private readonly buckets = new Map<string, BucketState>();

  constructor(limits: readonly ProviderRateLimit[]) {
    for (const limit of limits) {
      if (limit.capacity <= 0 || limit.refillPerSecond <= 0) {
        throw new Error(`Invalid rate limit for ${limit.providerId}`);
      }
      this.buckets.set(limit.providerId, {
        ...limit,
        tokens: limit.capacity,
        lastRefillAt: performance.now(),
      });
    }
  }

  tryAcquire(providerId: string): boolean {
    const bucket = this.buckets.get(providerId);
    if (!bucket) return true;
    this.refill(bucket);
    if (bucket.tokens < 1) return false;
    bucket.tokens -= 1;
    return true;
  }

  async acquire(providerId: string, signal: AbortSignal): Promise<void> {
    const bucket = this.buckets.get(providerId);
    if (!bucket) return;
    while (!this.tryAcquire(providerId)) {
      const waitMs = Math.max(1, Math.ceil(1_000 / bucket.refillPerSecond));
      await abortableDelay(waitMs, signal);
    }
  }

  private refill(bucket: BucketState): void {
    const now = performance.now();
    const elapsedSeconds = (now - bucket.lastRefillAt) / 1_000;
    bucket.tokens = Math.min(bucket.capacity, bucket.tokens + elapsedSeconds * bucket.refillPerSecond);
    bucket.lastRefillAt = now;
  }
}

export async function abortableDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) throw signal.reason;
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(resolve, delayMs);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timeout);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
