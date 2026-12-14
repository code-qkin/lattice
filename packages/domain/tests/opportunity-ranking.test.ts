import type {
  ActivityDecisionResult,
  ActivityFeatureResult,
  TrendSignalResult,
} from "@lattice/contracts";
import { describe, expect, it } from "vitest";
import { rankActivityOpportunities } from "../src/index.js";

const activity: ActivityFeatureResult = {
  schemaVersion: 1,
  asOf: "2026-09-10T15:00:00.000Z",
  features: [
    {
      activityKey: "venue:rising",
      ecosystem: "EVM",
      chainId: "8453",
      protocolFamily: "UNISWAP_V3",
      latestObservedAt: "2026-09-10T15:00:00.000Z",
      latestEventId: "r:2",
      recencySeconds: 0,
      windows: [{ windowSeconds: 60, swapCount: 3, swapsPerMinute: 3, evidenceEventIds: ["r:2"] }],
    },
    {
      activityKey: "venue:ignored",
      ecosystem: "SOLANA",
      chainId: "solana-mainnet",
      protocolFamily: "JUPITER_V6",
      latestObservedAt: "2026-09-10T15:00:00.000Z",
      latestEventId: "i:1",
      recencySeconds: 0,
      windows: [{ windowSeconds: 60, swapCount: 1, swapsPerMinute: 1, evidenceEventIds: ["i:1"] }],
    },
  ],
};

const decisions: ActivityDecisionResult = {
  schemaVersion: 1,
  sourceSnapshotAsOf: activity.asOf,
  policy: { windowSeconds: 60, minSwapCount: 2, maxRecencySeconds: 30 },
  decisions: [
    {
      activityKey: "venue:rising",
      decision: "WATCH",
      reasonCodes: ["ACTIVITY_THRESHOLD_MET"],
      evaluatedMetrics: { windowSeconds: 60, swapCount: 3, swapsPerMinute: 3, recencySeconds: 0 },
      evidenceEventIds: ["r:2"],
    },
    {
      activityKey: "venue:ignored",
      decision: "IGNORE",
      reasonCodes: ["INSUFFICIENT_ACTIVITY"],
      evaluatedMetrics: { windowSeconds: 60, swapCount: 1, swapsPerMinute: 1, recencySeconds: 0 },
      evidenceEventIds: ["i:1"],
    },
  ],
};

const trends: TrendSignalResult = {
  schemaVersion: 1,
  previousSnapshotAsOf: "2026-09-10T14:59:00.000Z",
  currentSnapshotAsOf: activity.asOf,
  windowSeconds: 60,
  minDeltaSwapCount: 1,
  signals: [
    {
      activityKey: "venue:rising",
      direction: "RISING",
      windowSeconds: 60,
      previousSwapCount: 1,
      currentSwapCount: 3,
      deltaSwapCount: 2,
      currentRecencySeconds: 0,
      evidenceEventIds: ["r:1", "r:2"],
    },
    {
      activityKey: "venue:ignored",
      direction: "STABLE",
      windowSeconds: 60,
      previousSwapCount: 1,
      currentSwapCount: 1,
      deltaSwapCount: 0,
      currentRecencySeconds: 0,
      evidenceEventIds: ["i:1"],
    },
  ],
};

describe("rankActivityOpportunities", () => {
  it("ranks only watched rising activity and preserves evidence", () => {
    const result = rankActivityOpportunities(
      activity,
      decisions,
      trends,
      "2026-09-10T15:00:01.000Z",
    );
    expect(result.opportunities.map((item) => [item.activityKey, item.status, item.score])).toEqual(
      [
        ["venue:rising", "CANDIDATE", 90],
        ["venue:ignored", "REJECTED", 0],
      ],
    );
    expect(result.opportunities[0]?.evidenceEventIds).toEqual(["r:1", "r:2"]);
    expect(result.opportunities[1]?.rejectionReason).toBe("NOT_WATCHED");
  });

  it("keeps ranking output deterministic when inputs are reordered", () => {
    const reordered = rankActivityOpportunities(
      { ...activity, features: [...activity.features].reverse() },
      { ...decisions, decisions: [...decisions.decisions].reverse() },
      { ...trends, signals: [...trends.signals].reverse() },
      "2026-09-10T15:00:01.000Z",
    );
    expect(reordered).toEqual(
      rankActivityOpportunities(activity, decisions, trends, "2026-09-10T15:00:01.000Z"),
    );
  });
});
