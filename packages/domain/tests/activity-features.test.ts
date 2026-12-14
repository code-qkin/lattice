import { describe, expect, it } from "vitest";
import type { ActivityFeatureResult, EventEnvelope } from "@lattice/contracts";
import { JUPITER_V6_PROGRAM_ID } from "@lattice/contracts";
import {
  extractActivityFeatures,
  ReplayActivityFeatureMaterializer,
  ReplayActivitySnapshotJob,
} from "../src/index.js";

const evmSwap = (eventId: string, chainTimestamp: string): EventEnvelope => ({
  eventId,
  chainId: "8453",
  ecosystem: "EVM",
  eventType: "SWAP",
  source: "fixture",
  receivedAt: "2026-09-10T12:01:00.000Z",
  chainTimestamp,
  payload: {
    schemaVersion: 1,
    protocolFamily: "UNISWAP_V3",
    poolAddress: "0x1111111111111111111111111111111111111111",
    sender: "0x2222222222222222222222222222222222222222",
    recipient: "0x3333333333333333333333333333333333333333",
    amount0Delta: "10",
    amount1Delta: "-20",
    sqrtPriceX96: "1",
    liquidity: "2",
    tick: 3,
  },
  version: 1,
});

const solanaSwap = (eventId: string, chainTimestamp: string): EventEnvelope => ({
  eventId,
  chainId: "solana-mainnet",
  ecosystem: "SOLANA",
  eventType: "SWAP",
  source: "fixture",
  receivedAt: "2026-09-10T12:01:00.000Z",
  chainTimestamp,
  payload: {
    schemaVersion: 1,
    protocolFamily: "JUPITER_V6",
    programId: JUPITER_V6_PROGRAM_ID,
    instructionIndex: 0,
    amm: "So11111111111111111111111111111111111111112",
    inputMint: "So11111111111111111111111111111111111111112",
    inputAmount: "100",
    outputMint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    outputAmount: "200",
  },
  version: 1,
});

describe("extractActivityFeatures", () => {
  it("extracts deterministic, auditable EVM and Solana activity features", () => {
    const inputs = [
      solanaSwap("sol:2", "2026-09-10T11:58:30.000Z"),
      evmSwap("evm:latest", "2026-09-10T11:59:50.000Z"),
      evmSwap("evm:boundary", "2026-09-10T11:59:00.000Z"),
    ];

    const result = extractActivityFeatures(inputs, {
      asOf: "2026-09-10T12:00:00.000Z",
      windowSeconds: [300, 60, 60],
    });

    expect(result.schemaVersion).toBe(1);
    expect(result.features.map((feature) => feature.activityKey)).toEqual([
      "evm:8453:pool:0x1111111111111111111111111111111111111111",
      "solana:solana-mainnet:amm:So11111111111111111111111111111111111111112",
    ]);
    expect(result.features[0]).toMatchObject({
      latestEventId: "evm:latest",
      recencySeconds: 10,
      windows: [
        {
          windowSeconds: 60,
          swapCount: 2,
          swapsPerMinute: 2,
          evidenceEventIds: ["evm:boundary", "evm:latest"],
        },
        {
          windowSeconds: 300,
          swapCount: 2,
          swapsPerMinute: 0.4,
          evidenceEventIds: ["evm:boundary", "evm:latest"],
        },
      ],
    });
    expect(result.features[1]?.windows).toEqual([
      { windowSeconds: 60, swapCount: 0, swapsPerMinute: 0, evidenceEventIds: [] },
      { windowSeconds: 300, swapCount: 1, swapsPerMinute: 0.2, evidenceEventIds: ["sol:2"] },
    ]);

    expect(
      extractActivityFeatures([...inputs].reverse(), {
        asOf: "2026-09-10T12:00:00.000Z",
        windowSeconds: [60, 300],
      }),
    ).toEqual(result);
  });

  it("returns no features for an empty event set", () => {
    expect(
      extractActivityFeatures([], {
        asOf: "2026-09-10T12:00:00.000Z",
        windowSeconds: [60],
      }).features,
    ).toEqual([]);
  });

  it("reads only the replay lookback range before extracting features", async () => {
    const calls: Array<[string, string]> = [];
    const materializer = new ReplayActivityFeatureMaterializer({
      async listReplaySwaps(fromInclusive, toInclusive) {
        calls.push([fromInclusive, toInclusive]);
        return [evmSwap("evm:recent", "2026-09-10T11:59:50.000Z")];
      },
    });

    const result = await materializer.materialize({
      asOf: "2026-09-10T12:00:00.000Z",
      windowSeconds: [60, 300],
    });

    expect(calls).toEqual([["2026-09-10T11:55:00.000Z", "2026-09-10T12:00:00.000Z"]]);
    expect(result.features[0]).toMatchObject({
      latestEventId: "evm:recent",
      recencySeconds: 10,
    });
  });

  it("writes the materialized replay snapshot once and reports persistence", async () => {
    const saved: ActivityFeatureResult[] = [];
    const job = new ReplayActivitySnapshotJob(
      {
        async listReplaySwaps() {
          return [evmSwap("evm:save", "2026-09-10T11:59:50.000Z")];
        },
      },
      {
        async saveSnapshot(snapshot) {
          saved.push(snapshot);
          return true;
        },
      },
    );

    const result = await job.run({
      asOf: "2026-09-10T12:00:00.000Z",
      windowSeconds: [60],
    });

    expect(result.inserted).toBe(true);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toEqual(result.snapshot);
    expect(result.snapshot.features[0]?.latestEventId).toBe("evm:save");
  });

  it("rejects unsupported or malformed events and future observations", () => {
    expect(() =>
      extractActivityFeatures(
        [{ ...evmSwap("bad:type", "2026-09-10T11:59:00.000Z"), eventType: "POOL_CREATED" }],
        { asOf: "2026-09-10T12:00:00.000Z", windowSeconds: [60] },
      ),
    ).toThrow("Activity features require SWAP events");

    expect(() =>
      extractActivityFeatures(
        [{ ...solanaSwap("bad:payload", "2026-09-10T11:59:00.000Z"), payload: {} }],
        { asOf: "2026-09-10T12:00:00.000Z", windowSeconds: [60] },
      ),
    ).toThrow();

    expect(() =>
      extractActivityFeatures([evmSwap("future", "2026-09-10T12:00:00.001Z")], {
        asOf: "2026-09-10T12:00:00.000Z",
        windowSeconds: [60],
      }),
    ).toThrow("Activity events cannot occur after asOf");

    expect(() =>
      extractActivityFeatures([], {
        asOf: "not-a-timestamp",
        windowSeconds: [60],
      }),
    ).toThrow();
    expect(() =>
      extractActivityFeatures([], {
        asOf: "2026-09-10T12:00:00.000Z",
        windowSeconds: [],
      }),
    ).toThrow("At least one activity window is required");
  });
});
