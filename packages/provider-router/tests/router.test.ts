import { describe, expect, it } from "vitest";
import {
  MockReadProvider,
  ProviderHealthTracker,
  ProviderRouter,
  type ProviderDescriptor,
} from "../src/index.js";

const descriptor = (id: string): ProviderDescriptor => ({
  id,
  ecosystem: "EVM",
  kind: "EVM_RPC",
  region: "local",
});

describe("ProviderRouter", () => {
  it("returns the fastest valid provider response", async () => {
    const health = new ProviderHealthTracker();
    const router = new ProviderRouter(
      [
        new MockReadProvider(descriptor("slow"), { block: 10 }, 35),
        new MockReadProvider(descriptor("fast"), { block: 11 }, 4),
      ],
      health,
    );

    const result = await router.route("head", { policy: "FASTEST" });

    expect(result.value).toEqual({ block: 11 });
    expect(result.providerIds).toEqual(["fast"]);
  });

  it("falls back after failure and records provider health", async () => {
    const health = new ProviderHealthTracker();
    const router = new ProviderRouter(
      [
        new MockReadProvider(descriptor("primary"), 0, 1, new Error("unavailable")),
        new MockReadProvider(descriptor("secondary"), 42, 1),
      ],
      health,
    );

    const result = await router.route("balance", { policy: "FALLBACK" });

    expect(result.value).toBe(42);
    expect(result.providerIds).toEqual(["secondary"]);
    expect(health.get("primary").failures).toBe(1);
  });

  it("requires matching responses for quorum", async () => {
    const health = new ProviderHealthTracker();
    const router = new ProviderRouter(
      [
        new MockReadProvider(descriptor("a"), { block: 100 }),
        new MockReadProvider(descriptor("b"), { block: 100 }),
        new MockReadProvider(descriptor("c"), { block: 99 }),
      ],
      health,
    );

    const result = await router.route("head", { policy: "QUORUM", quorum: 2 });

    expect(result.value).toEqual({ block: 100 });
    expect(result.providerIds).toEqual(["a", "b"]);
  });

  it("keeps transaction broadcast outside the read router", async () => {
    const health = new ProviderHealthTracker();
    const router = new ProviderRouter([new MockReadProvider(descriptor("a"), 1)], health);

    await expect(router.route("signed-transaction", { policy: "BROADCAST" })).rejects.toThrow(
      "execution router",
    );
  });
});
