import {
  EventProcessor,
  MemoryDeduplicationStore,
  MemoryEventRepository,
} from "@lattice/domain";
import { MemoryEventBus } from "@lattice/event-bus";
import { createSyntheticPoolEvent } from "./synthetic-event.js";

const bus = new MemoryEventBus();
const repository = new MemoryEventRepository();
const processor = new EventProcessor(new MemoryDeduplicationStore(), repository);
const results: unknown[] = [];

await bus.subscribe(async (event) => {
  results.push(await processor.process(event));
});

const event = createSyntheticPoolEvent();
await bus.publish(event);
await bus.publish({ ...event, source: "synthetic-rpc-b", providerLatencyMs: 41 });

console.log(
  JSON.stringify(
    {
      inputCopies: 2,
      persistedEvents: repository.events.length,
      results,
      safetyMode: "RESEARCH_ONLY",
    },
    null,
    2,
  ),
);
