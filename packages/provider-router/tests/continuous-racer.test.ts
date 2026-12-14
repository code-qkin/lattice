import { describe, expect, it } from "vitest";
import { ContinuousEventRacer, type ProviderEventFeed } from "../src/index.js";

describe("ContinuousEventRacer", () => {
  it("emits only the first provider copy of each canonical event", async () => {
    const controller = new AbortController();
    const racer = new ContinuousEventRacer();
    const winners: string[] = [];

    for await (const winner of racer.race([feed("fast", 1), feed("slow", 8)], controller.signal)) {
      winners.push(winner.winnerProviderId);
      controller.abort();
    }

    expect(winners).toEqual(["fast"]);
  });
});

function feed(providerId: string, delayMs: number): ProviderEventFeed {
  return {
    descriptor: { id: providerId, ecosystem: "EVM", kind: "EVM_WS", region: "test" },
    async *events() {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      yield {
        eventId: "evm:8453:block:0xabc",
        chainId: "8453",
        ecosystem: "EVM",
        eventType: "BLOCK",
        source: providerId,
        receivedAt: new Date().toISOString(),
        blockNumberOrSlot: "42",
        payload: {},
        version: 1,
      };
    },
  };
}
