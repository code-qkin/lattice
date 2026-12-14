import { JUPITER_V6_PROGRAM_ID } from "@lattice/contracts";
import {
  EventProcessor,
  EvmPoolRegistryProjector,
  MemoryDeduplicationStore,
  MemoryEventRepository,
  MemoryEvmPoolRegistry,
} from "@lattice/domain";
import { MemoryEventBus } from "@lattice/event-bus";
import {
  normalizeJupiterV6SwapEvent,
  normalizeUniswapV3PoolCreatedLog,
  normalizeUniswapV3SwapLog,
  UNISWAP_V3_POOL_CREATED_TOPIC,
  UNISWAP_V3_SWAP_TOPIC,
} from "@lattice/provider-router";
import { describe, expect, it } from "vitest";

const factory = "0x1111111111111111111111111111111111111111";
const token0 = "0x2222222222222222222222222222222222222222";
const token1 = "0x3333333333333333333333333333333333333333";
const pool = "0x4444444444444444444444444444444444444444";

describe("M2 dual-chain acceptance", () => {
  it("normalizes, enriches, deduplicates, and persists EVM and Jupiter replay events", async () => {
    const bus = new MemoryEventBus();
    const repository = new MemoryEventRepository();
    const processor = new EventProcessor(new MemoryDeduplicationStore(), repository);
    const projector = new EvmPoolRegistryProjector(new MemoryEvmPoolRegistry());
    const results: boolean[] = [];

    await bus.subscribe(async (event) => {
      const projected = await projector.apply(event);
      results.push((await processor.process(projected)).accepted);
    });

    const evmContext = {
      chainId: "8453",
      providerId: "replay-evm-m2",
      receivedAt: "2026-09-10T08:00:00.000Z",
    };
    const poolCreated = normalizeUniswapV3PoolCreatedLog(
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
      { ...evmContext, factoryAddresses: [factory] },
    );
    const evmSwap = normalizeUniswapV3SwapLog(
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
      evmContext,
    );
    if (!poolCreated || !evmSwap) throw new Error("Expected EVM fixtures to normalize");

    const jupiterSwap = normalizeJupiterV6SwapEvent(
      {
        programId: JUPITER_V6_PROGRAM_ID,
        signature:
          "mP7FuCbPJUQ8jbu5VeNLvHstYfpt9j3ExWF2yUsRH3wCxtLM6CGL7nA9YFyhqj3swrGinhg2ntYmuhi86jt2eLm",
        slot: 323_920_368,
        eventIndex: 2,
        instructionIndex: 4,
        chainTimestamp: "2026-09-10T08:00:00.000Z",
        event: {
          amm: "swapFpHZwjELNnjvThjajtiVmkz3yPQEHjLtka2fwHW",
          inputMint: "So11111111111111111111111111111111111111112",
          inputAmount: 50_000_000n,
          outputMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
          outputAmount: 29_666_093_455n,
        },
      },
      {
        chainId: "mainnet-beta",
        providerId: "replay-jupiter-v6-m2",
        receivedAt: "2026-09-10T08:00:00.050Z",
      },
    );

    for (const event of [poolCreated, evmSwap, jupiterSwap]) {
      await bus.publish(event);
      await bus.publish({ ...event, source: `${event.source}-duplicate` });
    }

    expect(results).toEqual([true, false, true, false, true, false]);
    expect(repository.events).toHaveLength(3);
    expect(repository.events[1]).toMatchObject({
      ecosystem: "EVM",
      eventType: "SWAP",
      payload: { poolAddress: pool, token0, token1, feeTier: 3000 },
    });
    expect(repository.events[2]).toMatchObject({
      ecosystem: "SOLANA",
      eventType: "SWAP",
      payload: {
        protocolFamily: "JUPITER_V6",
        inputAmount: "50000000",
        outputAmount: "29666093455",
      },
    });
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
