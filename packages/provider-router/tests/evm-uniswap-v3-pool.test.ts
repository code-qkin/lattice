import { describe, expect, it } from "vitest";
import {
  evmUniswapV3PoolCreatedRequest,
  normalizeUniswapV3PoolCreatedLog,
  UNISWAP_V3_POOL_CREATED_TOPIC,
} from "../src/index.js";

const factory = "0x1f98431c8ad98523631ae4a59f267346ea31f984";
const token0 = "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270";
const token1 = "0x2791bca1f2de4661ed88a30c99a7a9449aa84174";
const pool = "0xa374094527e1673a86de625aa59517c5de346d32";
const transactionHash = "0xdd69952945afae62bd125bf3ca0a8a75e021bc59f080dbd1c6f9f09d6fab508a";

describe("Uniswap V3 PoolCreated normalization", () => {
  it("decodes a real factory-log fixture into verified pool metadata", () => {
    const event = normalizeUniswapV3PoolCreatedLog(
      {
        address: factory,
        topics: [
          UNISWAP_V3_POOL_CREATED_TOPIC,
          addressTopic(token0),
          addressTopic(token1),
          unsignedWord(500n, true),
        ],
        data: `0x${unsignedWord(10n)}${addressWord(pool)}`,
        transactionHash,
        logIndex: "0xd6",
        blockNumber: "0x1100000",
      },
      {
        chainId: "137",
        providerId: "fixture",
        receivedAt: "2026-09-09T12:00:00.000Z",
        factoryAddresses: [factory],
      },
    );

    expect(event).toMatchObject({
      eventId: `evm:137:${transactionHash}:214`,
      eventType: "POOL_CREATED",
      payload: {
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        factoryAddress: factory,
        poolAddress: pool,
        token0,
        token1,
        feeTier: 500,
        tickSpacing: 10,
      },
    });
  });

  it("subscribes only to explicitly configured factories", () => {
    expect(evmUniswapV3PoolCreatedRequest([factory])).toEqual({
      jsonrpc: "2.0",
      id: 3,
      method: "eth_subscribe",
      params: [
        "logs",
        { address: factory, topics: [UNISWAP_V3_POOL_CREATED_TOPIC] },
      ],
    });
  });

  it("ignores matching logs emitted by an unapproved factory", () => {
    expect(
      normalizeUniswapV3PoolCreatedLog(
        {
          address: "0x9999999999999999999999999999999999999999",
          topics: [UNISWAP_V3_POOL_CREATED_TOPIC],
        },
        {
          chainId: "8453",
          providerId: "fixture",
          receivedAt: "2026-09-09T12:00:00.000Z",
          factoryAddresses: [factory],
        },
      ),
    ).toBeNull();
  });
});

function addressTopic(address: string): string {
  return `0x${address.slice(2).padStart(64, "0")}`;
}

function addressWord(address: string): string {
  return address.slice(2).padStart(64, "0");
}

function unsignedWord(value: bigint, prefixed = false): string {
  const word = value.toString(16).padStart(64, "0");
  return prefixed ? `0x${word}` : word;
}
