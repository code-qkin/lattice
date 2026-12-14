import { eventEnvelopeSchema, type EventEnvelope } from "@lattice/contracts";
import { hasCanonicalEventId } from "./canonical.js";
import type { ProviderEventFeed } from "./types.js";

export interface ContinuousRaceWinner {
  event: EventEnvelope;
  winnerProviderId: string;
}

type PendingResult = {
  index: number;
  result?: IteratorResult<EventEnvelope | unknown>;
  error?: unknown;
};

export class ContinuousEventRacer {
  constructor(private readonly dedupeWindow = 10_000) {
    if (!Number.isInteger(dedupeWindow) || dedupeWindow < 1) {
      throw new Error("Continuous racer dedupe window must be a positive integer");
    }
  }

  async *race(
    feeds: readonly ProviderEventFeed[],
    signal: AbortSignal,
  ): AsyncIterable<ContinuousRaceWinner> {
    if (feeds.length === 0) throw new Error("At least one event feed is required");

    const iterators = feeds.map((feed) => feed.events(signal)[Symbol.asyncIterator]());
    const pending = new Map<number, Promise<PendingResult>>();
    const failures: unknown[] = [];
    const seen = new Set<string>();
    const seenOrder: string[] = [];

    const schedule = (index: number) => {
      const iterator = iterators[index];
      if (!iterator) return;
      pending.set(
        index,
        iterator.next().then(
          (result) => ({ index, result }),
          (error: unknown) => ({ index, error }),
        ),
      );
    };

    for (let index = 0; index < iterators.length; index += 1) schedule(index);

    while (!signal.aborted && pending.size > 0) {
      const settled = await Promise.race(pending.values());
      pending.delete(settled.index);

      if (settled.error !== undefined) {
        failures.push(settled.error);
        continue;
      }
      if (!settled.result || settled.result.done) continue;
      schedule(settled.index);

      const parsed = eventEnvelopeSchema.safeParse(settled.result.value);
      if (!parsed.success || !hasCanonicalEventId(parsed.data) || seen.has(parsed.data.eventId)) {
        continue;
      }

      seen.add(parsed.data.eventId);
      seenOrder.push(parsed.data.eventId);
      if (seenOrder.length > this.dedupeWindow) {
        const expired = seenOrder.shift();
        if (expired) seen.delete(expired);
      }

      yield { event: parsed.data, winnerProviderId: feeds[settled.index]!.descriptor.id };
    }

    if (!signal.aborted && failures.length > 0) {
      throw new AggregateError(failures, "All continuous event feeds stopped");
    }
  }
}
