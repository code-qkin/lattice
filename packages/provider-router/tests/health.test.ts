import { describe, expect, it } from "vitest";
import { ProviderHealthTracker } from "../src/index.js";

describe("ProviderHealthTracker", () => {
  it("degrades and removes repeatedly failing providers from preferred rank", () => {
    const health = new ProviderHealthTracker();
    health.register("unstable", "EVM");
    health.register("stable", "EVM");
    health.recordSuccess("stable", 20);
    health.recordFailure("unstable");
    health.recordFailure("unstable");
    health.recordFailure("unstable");

    expect(health.get("unstable").status).toBe("down");
    expect(health.get("unstable").failureRate).toBe(1);
    expect(health.get("stable").successRate).toBe(1);
    expect(health.rank(["unstable", "stable"])[0]).toBe("stable");
  });
});
