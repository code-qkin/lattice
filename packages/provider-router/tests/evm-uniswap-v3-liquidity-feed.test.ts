import { describe, expect, it } from "vitest";
import {
  createUniswapV3LiquidityFeed,
  UNISWAP_V3_BURN_TOPIC,
  UNISWAP_V3_MINT_TOPIC,
} from "../src/index.js";

describe("createUniswapV3LiquidityFeed", () => {
  it("constructs a disabled-by-caller pool-scoped feed", () => {
    const { feed, health } = createUniswapV3LiquidityFeed({
      chainId: "8453",
      expectedHexChainId: "0x2105",
      providerId: "fixture-liquidity",
      url: "ws://127.0.0.1:9999",
      poolAddresses: ["0x1111111111111111111111111111111111111111"],
      maxReconnectAttempts: 0,
    });
    expect(feed.descriptor).toMatchObject({
      id: "fixture-liquidity",
      ecosystem: "EVM",
      kind: "EVM_WS",
    });
    expect(feed).toBeDefined();
    expect(health.get("fixture-liquidity").status).toBe("degraded");
    expect(UNISWAP_V3_MINT_TOPIC).toMatch(/^0x[0-9a-f]{64}$/);
    expect(UNISWAP_V3_BURN_TOPIC).toMatch(/^0x[0-9a-f]{64}$/);
  });
});
