import type { ProviderEventFeed } from "../src/index.js";
import { describe, expect, it } from "vitest";
import { EventRacer, MockEvmWsAdapter } from "../src/index.js";

const fixture = {
  chainId: "8453",
  blockNumber: "123",
  transactionHash: "0xRace",
  logIndex: 0,
  eventType: "POOL_CREATED" as const,
  payload: { pool: "0xpool" },
};

describe("EventRacer", () => {
  it("accepts the first valid canonical event and cancels slower feeds", async () => {
    const slow = new MockEvmWsAdapter({
      descriptor: { id: "evm-ws-a", ecosystem: "EVM", kind: "EVM_WS", region: "us-east" },
      delayMs: 40,
      fixture,
    });
    const fast = new MockEvmWsAdapter({
      descriptor: { id: "evm-ws-b", ecosystem: "EVM", kind: "EVM_WS", region: "eu-west" },
      delayMs: 5,
      fixture,
    });

    const result = await new EventRacer().firstValid([slow, fast]);

    expect(result.winnerProviderId).toBe("evm-ws-b");
    expect(result.event.eventId).toBe("evm:8453:0xrace:0");
    expect(result.event.source).toBe("evm-ws-b");
  });

  it("skips a non-canonical event", async () => {
    const invalid: ProviderEventFeed = {
      descriptor: { id: "bad-feed", ecosystem: "EVM", kind: "EVM_WS", region: "local" },
      async *events() {
        yield {
          eventId: "wrong-id",
          chainId: "8453",
          ecosystem: "EVM",
          eventType: "SWAP",
          source: "bad-feed",
          receivedAt: new Date().toISOString(),
          txHashOrSignature: "0xabc",
          eventIndex: 0,
          payload: {},
          version: 1,
        };
      },
    };
    const valid = new MockEvmWsAdapter({
      descriptor: { id: "valid-feed", ecosystem: "EVM", kind: "EVM_WS", region: "local" },
      delayMs: 5,
      fixture,
    });

    const result = await new EventRacer().firstValid([invalid, valid]);

    expect(result.winnerProviderId).toBe("valid-feed");
    expect(result.attempts.some((attempt) => attempt.outcome === "invalid")).toBe(true);
  });
});
