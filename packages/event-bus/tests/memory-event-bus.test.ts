import { describe, expect, it } from "vitest";
import { MemoryEventBus } from "../src/index.js";

describe("MemoryEventBus", () => {
  it("delivers a validated event", async () => {
    const bus = new MemoryEventBus();
    const received: string[] = [];
    await bus.subscribe((event) => {
      received.push(event.eventId);
    });
    await bus.publish({
      eventId: "solana:synthetic:1",
      chainId: "solana-mainnet",
      ecosystem: "SOLANA",
      eventType: "NFT_MINT",
      source: "fixture",
      receivedAt: new Date().toISOString(),
      payload: {},
      version: 1,
    });
    expect(received).toEqual(["solana:synthetic:1"]);
  });
});
