import { describe, expect, it } from "vitest";
import { ProviderRateLimiter } from "../src/index.js";

describe("ProviderRateLimiter", () => {
  it("enforces configured burst capacity without limiting unconfigured providers", () => {
    const limiter = new ProviderRateLimiter([
      { providerId: "public-rpc", capacity: 2, refillPerSecond: 1 },
    ]);

    expect(limiter.tryAcquire("public-rpc")).toBe(true);
    expect(limiter.tryAcquire("public-rpc")).toBe(true);
    expect(limiter.tryAcquire("public-rpc")).toBe(false);
    expect(limiter.tryAcquire("private-rpc")).toBe(true);
  });
});
