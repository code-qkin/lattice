import { describe, expect, it } from "vitest";
import {
  eventEnvelopeSchema,
  normalizedEvmPoolCreatedPayloadSchema,
  normalizedEvmSwapPayloadSchema,
  supportedReplayEventEnvelopeSchema,
} from "../src/index.js";

describe("eventEnvelopeSchema", () => {
  it("accepts a canonical synthetic event", () => {
    const event = eventEnvelopeSchema.parse({
      eventId: "evm:8453:0xabc:4",
      chainId: "8453",
      ecosystem: "EVM",
      eventType: "POOL_CREATED",
      source: "synthetic-rpc-a",
      receivedAt: "2026-09-08T12:00:00.000Z",
      blockNumberOrSlot: "35100000",
      txHashOrSignature: "0xabc",
      eventIndex: 4,
      providerLatencyMs: 18,
      payload: { token0: "0x1", token1: "0x2" },
      version: 1,
    });

    expect(event.eventType).toBe("POOL_CREATED");
  });

  it("rejects an unknown event type", () => {
    expect(() =>
      eventEnvelopeSchema.parse({
        eventId: "bad",
        chainId: "1",
        ecosystem: "EVM",
        eventType: "MAGIC",
        source: "test",
        receivedAt: "2026-09-08T12:00:00.000Z",
        payload: {},
        version: 1,
      }),
    ).toThrow();
  });
});

describe("normalizedEvmSwapPayloadSchema", () => {
  it("accepts exact integer strings without losing on-chain precision", () => {
    const payload = normalizedEvmSwapPayloadSchema.parse({
      schemaVersion: 1,
      protocolFamily: "UNISWAP_V3",
      poolAddress: "0x1111111111111111111111111111111111111111",
      sender: "0x2222222222222222222222222222222222222222",
      recipient: "0x3333333333333333333333333333333333333333",
      amount0Delta: "123456789012345678901234567890",
      amount1Delta: "-42",
      sqrtPriceX96: "79228162514264337593543950336",
      liquidity: "999999999999999999",
      tick: -120,
    });

    expect(payload.amount0Delta).toBe("123456789012345678901234567890");
  });

  it("rejects imprecise numeric values and incomplete metadata", () => {
    expect(() =>
      normalizedEvmSwapPayloadSchema.parse({
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        poolAddress: "0x1111111111111111111111111111111111111111",
        sender: "0x2222222222222222222222222222222222222222",
        recipient: "0x3333333333333333333333333333333333333333",
        amount0Delta: 12.5,
        amount1Delta: "-42",
        sqrtPriceX96: "1",
        liquidity: "2",
        tick: 0,
        token0: "0x4444444444444444444444444444444444444444",
      }),
    ).toThrow();
  });

  it("requires complete registry metadata when a swap is enriched", () => {
    expect(() =>
      normalizedEvmSwapPayloadSchema.parse({
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        poolAddress: "0x1111111111111111111111111111111111111111",
        sender: "0x2222222222222222222222222222222222222222",
        recipient: "0x3333333333333333333333333333333333333333",
        amount0Delta: "1",
        amount1Delta: "-2",
        sqrtPriceX96: "3",
        liquidity: "4",
        tick: 5,
        token0: "0x4444444444444444444444444444444444444444",
      }),
    ).toThrow("Swap pool metadata must be complete or absent");
  });
});

describe("normalizedEvmPoolCreatedPayloadSchema", () => {
  it("accepts verified V3 factory pool metadata", () => {
    expect(
      normalizedEvmPoolCreatedPayloadSchema.parse({
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        factoryAddress: "0x1111111111111111111111111111111111111111",
        poolAddress: "0x2222222222222222222222222222222222222222",
        token0: "0x3333333333333333333333333333333333333333",
        token1: "0x4444444444444444444444444444444444444444",
        feeTier: 3000,
        tickSpacing: 60,
      }),
    ).toMatchObject({ feeTier: 3000, tickSpacing: 60 });
  });
});

describe("supportedReplayEventEnvelopeSchema", () => {
  it("accepts only replay events with a supported normalized payload", () => {
    const event = supportedReplayEventEnvelopeSchema.parse({
      eventId: "evm:8453:0xabc:0",
      chainId: "8453",
      ecosystem: "EVM",
      eventType: "POOL_CREATED",
      source: "replay-fixture",
      receivedAt: "2026-09-09T12:00:00.000Z",
      blockNumberOrSlot: "35100000",
      payload: {
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        factoryAddress: "0x1111111111111111111111111111111111111111",
        poolAddress: "0x2222222222222222222222222222222222222222",
        token0: "0x3333333333333333333333333333333333333333",
        token1: "0x4444444444444444444444444444444444444444",
        feeTier: 3000,
        tickSpacing: 60,
      },
      version: 1,
    });

    expect(event.eventType).toBe("POOL_CREATED");
  });

  it("rejects unsupported types and malformed supported payloads", () => {
    const base = {
      eventId: "evm:8453:0xabc:0",
      chainId: "8453",
      ecosystem: "EVM" as const,
      source: "replay-fixture",
      receivedAt: "2026-09-09T12:00:00.000Z",
      payload: {},
      version: 1 as const,
    };

    expect(supportedReplayEventEnvelopeSchema.safeParse({ ...base, eventType: "BLOCK" }).success).toBe(false);
    expect(supportedReplayEventEnvelopeSchema.safeParse({ ...base, eventType: "SWAP" }).success).toBe(false);
  });
});
