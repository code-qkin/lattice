import { describe, expect, it } from "vitest";
import {
  evmUniswapV3LiquidityRequests,
  normalizeUniswapV3LiquidityLog,
  normalizeUniswapV3LiquidityRpcMessage,
  UNISWAP_V3_BURN_TOPIC,
  UNISWAP_V3_MINT_TOPIC,
  type EvmLiquiditySubscriptionState,
} from "../src/index.js";

const word = (value: bigint) => value.toString(16).padStart(64, "0");
const addressTopic = (address: string) => `0x${"0".repeat(24)}${address.slice(2)}`;
const base = {
  address: "0x1111111111111111111111111111111111111111",
  transactionHash: `0x${"a".repeat(64)}`,
  logIndex: "0x0",
  blockNumber: "0x10",
};

describe("normalizeUniswapV3LiquidityLog", () => {
  it("builds a pool-scoped Mint/Burn log subscription", () => {
    expect(evmUniswapV3LiquidityRequests([base.address])[1]).toMatchObject({
      method: "eth_subscribe",
      params: [
        "logs",
        { address: base.address, topics: [[UNISWAP_V3_MINT_TOPIC, UNISWAP_V3_BURN_TOPIC]] },
      ],
    });
  });

  it("requires chain validation and subscription acknowledgement", () => {
    const state = { chainValidated: false };
    const options = {
      chainId: "8453",
      providerId: "fixture",
      receivedAt: "2026-09-10T00:00:00.000Z",
      expectedHexChainId: "0x2105",
      state,
    };
    expect(() =>
      normalizeUniswapV3LiquidityRpcMessage({ method: "eth_subscription", params: {} }, options),
    ).toThrow("chain ID");
    expect(
      normalizeUniswapV3LiquidityRpcMessage({ id: 1, result: "0x2105" }, options),
    ).toBeUndefined();
    expect(() =>
      normalizeUniswapV3LiquidityRpcMessage({ method: "eth_subscription", params: {} }, options),
    ).toThrow("acknowledged");
  });

  it("normalizes a Mint as positive liquidity", () => {
    const event = normalizeUniswapV3LiquidityLog(
      {
        ...base,
        topics: [
          UNISWAP_V3_MINT_TOPIC,
          addressTopic("0x2222222222222222222222222222222222222222"),
          addressTopic("0x3333333333333333333333333333333333333333"),
          `0x${word(0n)}`,
          `0x${word(60n)}`,
        ],
        data: `0x${word(10n)}${word(1n)}${word(2n)}`,
      },
      { chainId: "8453", providerId: "fixture", receivedAt: "2026-09-10T00:00:00.000Z" },
    );
    expect(event).toMatchObject({
      eventType: "LIQUIDITY_ADDED",
      payload: {
        owner: "0x3333333333333333333333333333333333333333",
        liquidityDelta: "10",
        tickLower: 0,
        tickUpper: 60,
      },
    });
  });

  it("normalizes a Burn as negative liquidity", () => {
    const event = normalizeUniswapV3LiquidityLog(
      {
        ...base,
        topics: [
          UNISWAP_V3_BURN_TOPIC,
          addressTopic("0x3333333333333333333333333333333333333333"),
          `0x${word((1n << 256n) - 60n)}`,
          `0x${word(60n)}`,
        ],
        data: `0x${word(7n)}${word(1n)}${word(2n)}`,
      },
      { chainId: "8453", providerId: "fixture", receivedAt: "2026-09-10T00:00:00.000Z" },
    );
    expect(event).toMatchObject({
      eventType: "LIQUIDITY_REMOVED",
      payload: {
        owner: "0x3333333333333333333333333333333333333333",
        liquidityDelta: "-7",
        tickLower: -60,
        tickUpper: 60,
      },
    });
  });

  it("forwards an acknowledged Mint log as a normalized event", () => {
    const state: EvmLiquiditySubscriptionState = { chainValidated: false };
    const options = {
      chainId: "8453",
      providerId: "fixture",
      receivedAt: "2026-09-10T00:00:00.000Z",
      expectedHexChainId: "0x2105",
      state,
    };
    normalizeUniswapV3LiquidityRpcMessage({ id: 1, result: "0x2105" }, options);
    normalizeUniswapV3LiquidityRpcMessage({ id: 2, result: "liq-sub-1" }, options);
    const event = normalizeUniswapV3LiquidityRpcMessage(
      {
        method: "eth_subscription",
        params: {
          subscription: "liq-sub-1",
          result: {
            ...base,
            topics: [
              UNISWAP_V3_MINT_TOPIC,
              addressTopic("0x2222222222222222222222222222222222222222"),
              addressTopic("0x3333333333333333333333333333333333333333"),
              `0x${word(0n)}`,
              `0x${word(60n)}`,
            ],
            data: `0x${word(10n)}${word(1n)}${word(2n)}`,
          },
        },
      },
      options,
    );
    expect(event).toMatchObject({
      eventType: "LIQUIDITY_ADDED",
      payload: { liquidityDelta: "10" },
    });
  });
});
