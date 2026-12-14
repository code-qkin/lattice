import type { Ecosystem } from "./types.js";

export type ProviderHealthStatus = "healthy" | "degraded" | "down";

export interface ProviderHealth {
  providerId: string;
  ecosystem: Ecosystem;
  latencyEwmaMs: number;
  successes: number;
  failures: number;
  successRate: number;
  failureRate: number;
  consecutiveFailures: number;
  headLag: number;
  wsConnected: boolean;
  status: ProviderHealthStatus;
  score: number;
}

export class ProviderHealthTracker {
  private readonly records = new Map<string, ProviderHealth>();

  register(providerId: string, ecosystem: Ecosystem): void {
    if (this.records.has(providerId)) return;
    this.records.set(providerId, {
      providerId,
      ecosystem,
      latencyEwmaMs: 0,
      successes: 0,
      failures: 0,
      successRate: 1,
      failureRate: 0,
      consecutiveFailures: 0,
      headLag: 0,
      wsConnected: false,
      status: "degraded",
      score: 75,
    });
  }

  recordSuccess(providerId: string, latencyMs?: number): void {
    const health = this.require(providerId);
    health.successes += 1;
    health.consecutiveFailures = 0;
    if (latencyMs !== undefined) {
      health.latencyEwmaMs =
        health.latencyEwmaMs === 0 ? latencyMs : health.latencyEwmaMs * 0.8 + latencyMs * 0.2;
    }
    this.recalculate(health);
  }

  recordFailure(providerId: string): void {
    const health = this.require(providerId);
    health.failures += 1;
    health.consecutiveFailures += 1;
    this.recalculate(health);
  }

  updateChainState(providerId: string, headLag: number, wsConnected: boolean): void {
    const health = this.require(providerId);
    health.headLag = Math.max(0, headLag);
    health.wsConnected = wsConnected;
    this.recalculate(health);
  }

  get(providerId: string): ProviderHealth {
    return { ...this.require(providerId) };
  }

  list(): ProviderHealth[] {
    return [...this.records.values()].map((health) => ({ ...health }));
  }

  rank(providerIds: readonly string[]): string[] {
    return [...providerIds].sort((left, right) => this.require(right).score - this.require(left).score);
  }

  private require(providerId: string): ProviderHealth {
    const health = this.records.get(providerId);
    if (!health) throw new Error(`Provider ${providerId} is not registered`);
    return health;
  }

  private recalculate(health: ProviderHealth): void {
    const total = health.successes + health.failures;
    const failureRate = total === 0 ? 0 : health.failures / total;
    health.failureRate = failureRate;
    health.successRate = 1 - failureRate;
    const latencyPenalty = Math.min(30, health.latencyEwmaMs / 20);
    const failurePenalty = failureRate * 45;
    const lagPenalty = Math.min(20, health.headLag * 4);
    const websocketPenalty = health.wsConnected ? 0 : 25;
    health.score = Math.max(0, Math.round(100 - latencyPenalty - failurePenalty - lagPenalty - websocketPenalty));
    health.status =
      health.consecutiveFailures >= 3 || health.score < 35
        ? "down"
        : health.score < 70
          ? "degraded"
          : "healthy";
  }
}
