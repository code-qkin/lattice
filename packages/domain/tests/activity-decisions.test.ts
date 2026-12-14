import type { ActivityFeatureResult } from "@lattice/contracts";
import { describe, expect, it } from "vitest";
import { evaluateActivityDecisions } from "../src/index.js";

const snapshot: ActivityFeatureResult = {
  schemaVersion: 1,
  asOf: "2026-09-10T13:00:00.000Z",
  features: [
    {
      activityKey: "venue:b",
      ecosystem: "SOLANA",
      chainId: "solana-mainnet",
      protocolFamily: "JUPITER_V6",
      latestObservedAt: "2026-09-10T12:59:00.000Z",
      latestEventId: "stale:1",
      recencySeconds: 60,
      windows: [
        {
          windowSeconds: 60,
          swapCount: 1,
          swapsPerMinute: 1,
          evidenceEventIds: ["stale:1"],
        },
      ],
    },
    {
      activityKey: "venue:a",
      ecosystem: "EVM",
      chainId: "8453",
      protocolFamily: "UNISWAP_V3",
      latestObservedAt: "2026-09-10T12:59:55.000Z",
      latestEventId: "active:3",
      recencySeconds: 5,
      windows: [
        {
          windowSeconds: 60,
          swapCount: 3,
          swapsPerMinute: 3,
          evidenceEventIds: ["active:1", "active:2", "active:3"],
        },
      ],
    },
  ],
};

describe("evaluateActivityDecisions", () => {
  it("produces deterministic decisions with metrics and evidence", () => {
    const result = evaluateActivityDecisions(snapshot, {
      windowSeconds: 60,
      minSwapCount: 2,
      maxRecencySeconds: 30,
    });

    expect(result.decisions).toEqual([
      {
        activityKey: "venue:a",
        decision: "WATCH",
        reasonCodes: ["ACTIVITY_THRESHOLD_MET"],
        evaluatedMetrics: {
          windowSeconds: 60,
          swapCount: 3,
          swapsPerMinute: 3,
          recencySeconds: 5,
        },
        evidenceEventIds: ["active:1", "active:2", "active:3"],
      },
      {
        activityKey: "venue:b",
        decision: "IGNORE",
        reasonCodes: ["INSUFFICIENT_ACTIVITY", "STALE_ACTIVITY"],
        evaluatedMetrics: {
          windowSeconds: 60,
          swapCount: 1,
          swapsPerMinute: 1,
          recencySeconds: 60,
        },
        evidenceEventIds: ["stale:1"],
      },
    ]);
  });

  it("ignores features when the configured evidence window is unavailable", () => {
    const result = evaluateActivityDecisions(snapshot, {
      windowSeconds: 300,
      minSwapCount: 1,
      maxRecencySeconds: 300,
    });
    expect(result.decisions[0]).toMatchObject({
      decision: "IGNORE",
      reasonCodes: ["WINDOW_UNAVAILABLE"],
      evidenceEventIds: [],
    });
  });
});
