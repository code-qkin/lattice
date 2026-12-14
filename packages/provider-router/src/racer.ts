import { eventEnvelopeSchema, type EventEnvelope } from "@lattice/contracts";
import { hasCanonicalEventId } from "./canonical.js";
import type { ProviderAttempt, ProviderEventFeed } from "./types.js";

export interface EventRaceResult {
  event: EventEnvelope;
  winnerProviderId: string;
  attempts: ProviderAttempt[];
}

export class EventRacer {
  async firstValid(feeds: readonly ProviderEventFeed[], timeoutMs = 5_000): Promise<EventRaceResult> {
    if (feeds.length === 0) throw new Error("At least one event feed is required");
    const controller = new AbortController();
    const attempts: ProviderAttempt[] = [];
    const timeout = setTimeout(() => controller.abort(new Error("Event race timed out")), timeoutMs);
    try {
      const winner = await Promise.any(
        feeds.map(async (feed) => {
          const startedAt = performance.now();
          try {
            for await (const candidate of feed.events(controller.signal)) {
              const parsed = eventEnvelopeSchema.safeParse(candidate);
              if (!parsed.success || !hasCanonicalEventId(parsed.data)) {
                attempts.push({
                  providerId: feed.descriptor.id,
                  latencyMs: performance.now() - startedAt,
                  outcome: "invalid",
                });
                continue;
              }
              attempts.push({
                providerId: feed.descriptor.id,
                latencyMs: performance.now() - startedAt,
                outcome: "success",
              });
              return { event: parsed.data, winnerProviderId: feed.descriptor.id };
            }
            throw new Error(`Feed ${feed.descriptor.id} ended without a valid event`);
          } catch (error) {
            if (!controller.signal.aborted) {
              attempts.push({
                providerId: feed.descriptor.id,
                latencyMs: performance.now() - startedAt,
                outcome: "failure",
                error: error instanceof Error ? error.message : String(error),
              });
            }
            throw error;
          }
        }),
      );
      controller.abort();
      return { ...winner, attempts };
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  }
}
