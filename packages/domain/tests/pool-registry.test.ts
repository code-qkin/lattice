import { describe, expect, it } from "vitest";
import {
  normalizeUniswapV3PoolCreatedLog,
  normalizeUniswapV3SwapLog,
  UNISWAP_V3_POOL_CREATED_TOPIC,
  UNISWAP_V3_SWAP_TOPIC,
} from "@lattice/provider-router";
import { EvmPoolRegistryProjector, MemoryEvmPoolRegistry } from "../src/index.js";

const factory = "0x1111111111111111111111111111111111111111";
const token0 = "0x2222222222222222222222222222222222222222";
const token1 = "0x3333333333333333333333333333333333333333";
const pool = "0x4444444444444444444444444444444444444444";

describe("EvmPoolRegistryProjector", () => {
  it("projects a factory event and enriches the next swap end to end", async () => {
    const registry = new MemoryEvmPoolRegistry();
    const projector = new EvmPoolRegistryProjector(registry);
    const context = {
      chainId: "8453",
      providerId: "fixture",
      receivedAt: "2026-09-09T12:00:00.000Z",
    };
    const created = normalizeUniswapV3PoolCreatedLog(
      {
        address: factory,
        topics: [
          UNISWAP_V3_POOL_CREATED_TOPIC,
          addressTopic(token0),
          addressTopic(token1),
          topicWord(3000n),
        ],
        data: `0x${word(60n)}${addressWord(pool)}`,
        transactionHash: hash("aa"),
        logIndex: "0x1",
        blockNumber: "0x64",
      },
      { ...context, factoryAddresses: [factory] },
    );
    if (!created) throw new Error("Expected PoolCreated fixture to decode");
    await projector.apply(created);

    const swap = normalizeUniswapV3SwapLog(
      {
        address: pool,
        topics: [
          UNISWAP_V3_SWAP_TOPIC,
          addressTopic("0x5555555555555555555555555555555555555555"),
          addressTopic("0x6666666666666666666666666666666666666666"),
        ],
        data: `0x${signedWord(100n)}${signedWord(-200n)}${word(300n)}${word(400n)}${signedWord(5n)}`,
        transactionHash: hash("bb"),
        logIndex: "0x2",
        blockNumber: "0x65",
      },
      context,
    );
    if (!swap) throw new Error("Expected Swap fixture to decode");

    await expect(projector.apply(swap)).resolves.toMatchObject({
      eventType: "SWAP",
      payload: { poolAddress: pool, token0, token1, feeTier: 3000 },
    });
  });

  it("leaves swaps explicitly unenriched when the pool is unknown", async () => {
    const projector = new EvmPoolRegistryProjector(new MemoryEvmPoolRegistry());
    const event = {
      eventId: `evm:8453:${hash("cc")}:0`,
      chainId: "8453",
      ecosystem: "EVM" as const,
      eventType: "SWAP" as const,
      source: "fixture",
      receivedAt: "2026-09-09T12:00:00.000Z",
      blockNumberOrSlot: "1",
      txHashOrSignature: hash("cc"),
      eventIndex: 0,
      payload: {
        schemaVersion: 1 as const,
        protocolFamily: "UNISWAP_V3" as const,
        poolAddress: pool,
        sender: "0x5555555555555555555555555555555555555555",
        recipient: "0x6666666666666666666666666666666666666666",
        amount0Delta: "1",
        amount1Delta: "-2",
        sqrtPriceX96: "3",
        liquidity: "4",
        tick: 5,
      },
      version: 1 as const,
    };

    await expect(projector.apply(event)).resolves.toEqual(event);
  });
});

function addressTopic(address: string): string {
  return `0x${addressWord(address)}`;
}

function addressWord(address: string): string {
  return address.slice(2).padStart(64, "0");
}

function topicWord(value: bigint): string {
  return `0x${word(value)}`;
}

function word(value: bigint): string {
  return value.toString(16).padStart(64, "0");
}

function signedWord(value: bigint): string {
  return word(value < 0n ? (1n << 256n) + value : value);
}

function hash(byte: string): string {
  return `0x${byte.repeat(32)}`;
}
