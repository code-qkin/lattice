import { describe, expect, it } from "vitest";
import {
  EventProcessor,
  MemoryDeduplicationStore,
  MemoryEventRepository,
} from "../src/index.js";

const event = {
  eventId: "evm:8453:0xfeed:0",
  chainId: "8453",
  ecosystem: "EVM" as const,
  eventType: "POOL_CREATED" as const,
  source: "rpc-a",
  receivedAt: "2026-09-08T12:00:00.000Z",
  payload: { pair: "0xbeef" },
  version: 1 as const,
};

describe("EventProcessor", () => {
  it("persists only the first copy of a raced provider event", async () => {
    const repository = new MemoryEventRepository();
    const processor = new EventProcessor(new MemoryDeduplicationStore(), repository);

    expect(await processor.process(event)).toEqual({
      eventId: event.eventId,
      accepted: true,
      duplicate: false,
    });
    expect(await processor.process({ ...event, source: "rpc-b" })).toEqual({
      eventId: event.eventId,
      accepted: false,
      duplicate: true,
    });
    expect(repository.events).toHaveLength(1);
  });

  it("releases a claimed ID when persistence fails so delivery can retry", async () => {
    const deduplication = new MemoryDeduplicationStore();
    let attempts = 0;
    const processor = new EventProcessor(deduplication, {
      async save() {
        attempts += 1;
        if (attempts === 1) throw new Error("temporary database failure");
        return true;
      },
    });

    await expect(processor.process(event)).rejects.toThrow("temporary database failure");
    await expect(processor.process(event)).resolves.toEqual({
      eventId: event.eventId,
      accepted: true,
      duplicate: false,
    });
    expect(attempts).toBe(2);
  });
});
