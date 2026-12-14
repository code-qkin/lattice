import { loadRootConfig } from "@lattice/config";
import { describe, expect, it } from "vitest";
import { createBaseLiquidityFeed } from "../src/base-liquidity-feed.js";

describe("createBaseLiquidityFeed", () => {
  it("creates a Base-scoped liquidity feed without connecting", () => {
    const { feed } = createBaseLiquidityFeed(loadRootConfig(), {
      providerId: "fixture-base-liquidity",
      url: "ws://127.0.0.1:9999",
      poolAddresses: ["0x1111111111111111111111111111111111111111"],
    });
    expect(feed.descriptor).toMatchObject({
      id: "fixture-base-liquidity",
      ecosystem: "EVM",
      kind: "EVM_WS",
    });
  });
});
