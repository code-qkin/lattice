import { eventEnvelopeSchema, type EventEnvelope, type IngestionResult } from "@lattice/contracts";

export * from "./pool-registry.js";
export * from "./activity-features.js";
export * from "./activity-decisions.js";
export * from "./trend-signals.js";
export * from "./opportunity-ranking.js";
export * from "./liquidity-activity.js";
export * from "./paper-execution.js";
export * from "./paper-portfolio.js";
export * from "./paper-risk.js";
export * from "./paper-trading.js";
export * from "./paper-session.js";
export * from "./paper-performance.js";
export * from "./paper-replay.js";
export * from "./paper-strategy.js";
export * from "./strategy-modules.js";
export * from "./guarded-execution.js";
export * from "./solana-execution.js";
export * from "./evm-execution.js";
export * from "./evm-chain-profiles.js";
export * from "./wallet-manager.js";
export * from "./paper-metrics.js";
export * from "./propagation.js";
export * from "./liquidity-quality.js";
export * from "./liquidity-yield.js";
export * from "./wallet-scoring.js";
export * from "./wallet-pnl.js";
export * from "./wallet-cohorts.js";
export * from "./wallet-rotations.js";
export * from "./wallet-rotation-adapter.js";
export * from "./gem-scoring.js";
export * from "./research-thesis.js";
export * from "./nft-gem-scoring.js";
export * from "./encrypted-vault.js";
export * from "./wallet-vault-manager.js";

export interface DeduplicationStore {
  claim(eventId: string, ttlSeconds: number): Promise<boolean>;
  release(eventId: string): Promise<void>;
}

export interface EventRepository {
  save(event: EventEnvelope): Promise<boolean>;
}

export interface ProcessorTelemetry {
  observe(
    event: EventEnvelope,
    result: "accepted" | "duplicate" | "failed",
    elapsedSeconds: number,
  ): void;
}

export class EventProcessor {
  constructor(
    private readonly deduplication: DeduplicationStore,
    private readonly repository: EventRepository,
    private readonly telemetry?: ProcessorTelemetry,
    private readonly deduplicationTtlSeconds = 86_400,
  ) {}

  async process(input: EventEnvelope): Promise<IngestionResult> {
    const startedAt = performance.now();
    const event = eventEnvelopeSchema.parse(input);
    let claimed = false;
    try {
      claimed = await this.deduplication.claim(event.eventId, this.deduplicationTtlSeconds);
      if (!claimed) {
        this.telemetry?.observe(event, "duplicate", (performance.now() - startedAt) / 1_000);
        return { eventId: event.eventId, accepted: false, duplicate: true };
      }

      const inserted = await this.repository.save(event);
      const result = inserted ? "accepted" : "duplicate";
      this.telemetry?.observe(event, result, (performance.now() - startedAt) / 1_000);
      return { eventId: event.eventId, accepted: inserted, duplicate: !inserted };
    } catch (error) {
      if (claimed) await this.deduplication.release(event.eventId);
      this.telemetry?.observe(event, "failed", (performance.now() - startedAt) / 1_000);
      throw error;
    }
  }
}

export class MemoryDeduplicationStore implements DeduplicationStore {
  private readonly ids = new Set<string>();

  async claim(eventId: string): Promise<boolean> {
    if (this.ids.has(eventId)) return false;
    this.ids.add(eventId);
    return true;
  }

  async release(eventId: string): Promise<void> {
    this.ids.delete(eventId);
  }
}

export class MemoryEventRepository implements EventRepository {
  readonly events: EventEnvelope[] = [];

  async save(event: EventEnvelope): Promise<boolean> {
    if (this.events.some((candidate) => candidate.eventId === event.eventId)) return false;
    this.events.push(event);
    return true;
  }
}
