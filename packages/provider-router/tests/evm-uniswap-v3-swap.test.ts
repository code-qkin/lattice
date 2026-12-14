import { describe, expect, it } from "vitest";
import {
  evmUniswapV3SwapRequests,
  normalizeUniswapV3SwapLog,
  normalizeUniswapV3SwapRpcMessage,
  UNISWAP_V3_SWAP_TOPIC,
} from "../src/evm-uniswap-v3-swap.js";

const sender = "0x1111111111111111111111111111111111111111";
const recipient = "0x2222222222222222222222222222222222222222";
const pool = "0x3333333333333333333333333333333333333333";
const transactionHash = `0x${"ab".repeat(32)}`;

describe("normalizeUniswapV3SwapLog", () => {
  it("decodes a V3-compatible swap without losing integer precision", () => {
    const event = normalizeUniswapV3SwapLog(
      {
        address: pool.toUpperCase().replace("0X", "0x"),
        topics: [UNISWAP_V3_SWAP_TOPIC, addressTopic(sender), addressTopic(recipient)],
        data: encodeWords([
          signedWord(1_000_000n),
          signedWord(-500_000_000_000_000_000n),
          unsignedWord(79_228_162_514_264_337_593_543_950_336n),
          unsignedWord(123_456_789_012_345_678n),
          signedWord(-120n),
        ]),
        transactionHash,
        logIndex: "0x4",
        blockNumber: "0x218711a",
      },
      {
        chainId: "8453",
        providerId: "base-rpc-a",
        receivedAt: "2026-09-09T12:00:00.000Z",
        providerLatencyMs: 17,
      },
    );

    expect(event).toMatchObject({
      eventId: `evm:8453:${transactionHash}:4`,
      eventType: "SWAP",
      blockNumberOrSlot: "35156250",
      providerLatencyMs: 17,
      payload: {
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        poolAddress: pool,
        sender,
        recipient,
        amount0Delta: "1000000",
        amount1Delta: "-500000000000000000",
        sqrtPriceX96: "79228162514264337593543950336",
        liquidity: "123456789012345678",
        tick: -120,
      },
    });
  });

  it("ignores unrelated log topics", () => {
    expect(
      normalizeUniswapV3SwapLog(
        { topics: [`0x${"00".repeat(32)}`] },
        { chainId: "8453", providerId: "test", receivedAt: "2026-09-09T12:00:00.000Z" },
      ),
    ).toBeNull();
  });

  it("rejects malformed ABI sign extension", () => {
    expect(() =>
      normalizeUniswapV3SwapLog(
        {
          address: pool,
          topics: [UNISWAP_V3_SWAP_TOPIC, addressTopic(sender), addressTopic(recipient)],
          data: encodeWords([
            signedWord(1n),
            signedWord(-1n),
            unsignedWord(1n),
            unsignedWord(2n),
            unsignedWord((1n << 24n) - 1n),
          ]),
          transactionHash,
          logIndex: "0x0",
          blockNumber: "0x1",
        },
        { chainId: "8453", providerId: "test", receivedAt: "2026-09-09T12:00:00.000Z" },
      ),
    ).toThrow("Invalid int24 ABI sign extension");
  });
});

describe("Uniswap V3 swap subscription", () => {
  it("builds a topic-filtered request with normalized pool filters", () => {
    expect(evmUniswapV3SwapRequests([pool.toUpperCase().replace("0X", "0x")])).toEqual([
      { jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] },
      {
        jsonrpc: "2.0",
        id: 2,
        method: "eth_subscribe",
        params: ["logs", { topics: [UNISWAP_V3_SWAP_TOPIC], address: pool }],
      },
    ]);
  });

  it("validates chain and subscription state before decoding notifications", () => {
    const state = { chainValidated: false };
    const common = {
      chainId: "8453",
      expectedHexChainId: "0x2105",
      providerId: "base-rpc-a",
      receivedAt: "2026-09-09T12:00:00.000Z",
      state,
    };
    expect(
      normalizeUniswapV3SwapRpcMessage({ jsonrpc: "2.0", id: 1, result: "0x2105" }, common),
    ).toBeUndefined();
    expect(
      normalizeUniswapV3SwapRpcMessage({ jsonrpc: "2.0", id: 2, result: "swap-sub-1" }, common),
    ).toBeUndefined();

    const event = normalizeUniswapV3SwapRpcMessage(
      {
        jsonrpc: "2.0",
        method: "eth_subscription",
        params: {
          subscription: "swap-sub-1",
          result: {
            address: pool,
            topics: [UNISWAP_V3_SWAP_TOPIC, addressTopic(sender), addressTopic(recipient)],
            data: encodeWords([
              signedWord(10n),
              signedWord(-20n),
              unsignedWord(30n),
              unsignedWord(40n),
              signedWord(50n),
            ]),
            transactionHash,
            logIndex: "0x1",
            blockNumber: "0x2",
          },
        },
      },
      common,
    );

    expect(state).toEqual({ chainValidated: true, subscriptionId: "swap-sub-1" });
    expect(event?.eventId).toBe(`evm:8453:${transactionHash}:1`);
  });

  it("rejects notifications from an unrecognized subscription", () => {
    expect(() =>
      normalizeUniswapV3SwapRpcMessage(
        {
          jsonrpc: "2.0",
          method: "eth_subscription",
          params: { subscription: "wrong", result: {} },
        },
        {
          chainId: "8453",
          expectedHexChainId: "0x2105",
          providerId: "test",
          receivedAt: "2026-09-09T12:00:00.000Z",
          state: { chainValidated: true, subscriptionId: "expected" },
        },
      ),
    ).toThrow("unknown subscription");
  });
});

function addressTopic(address: string): string {
  return `0x${address.slice(2).padStart(64, "0")}`;
}

function encodeWords(words: string[]): string {
  return `0x${words.join("")}`;
}

function unsignedWord(value: bigint): string {
  return value.toString(16).padStart(64, "0");
}

function signedWord(value: bigint): string {
  const encoded = value < 0n ? (1n << 256n) + value : value;
  return unsignedWord(encoded);
}
