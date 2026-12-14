import {
  EventProcessor,
  MemoryDeduplicationStore,
  MemoryEventRepository,
} from "@lattice/domain";
import { MemoryEventBus } from "@lattice/event-bus";
import { describe, expect, it } from "vitest";
import { createSyntheticPoolEvent } from "../src/synthetic-event.js";

describe("synthetic event flow", () => {
  it("races duplicate feeds and persists the first valid event once", async () => {
    const bus = new MemoryEventBus();
    const repository = new MemoryEventRepository();
    const processor = new EventProcessor(new MemoryDeduplicationStore(), repository);
    const results: boolean[] = [];
    await bus.subscribe(async (event) => {
      results.push((await processor.process(event)).accepted);
    });

    const event = createSyntheticPoolEvent();
    await bus.publish(event);
    await bus.publish({ ...event, source: "synthetic-rpc-b" });

    expect(results).toEqual([true, false]);
    expect(repository.events).toHaveLength(1);
  });
});
