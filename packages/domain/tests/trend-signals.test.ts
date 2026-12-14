import type { ActivityFeatureResult } from "@lattice/contracts";
import { describe, expect, it } from "vitest";
import { detectTrendSignals } from "../src/index.js";

const feature = (
  activityKey: string,
  asOf: string,
  swapCount: number,
  evidenceEventIds: string[],
): ActivityFeatureResult => ({
  schemaVersion: 1,
  asOf,
  features: [
    {
      activityKey,
      ecosystem: "EVM",
      chainId: "8453",
      protocolFamily: "UNISWAP_V3",
      latestObservedAt: asOf,
      latestEventId: evidenceEventIds.at(-1) ?? `${activityKey}:latest`,
      recencySeconds: 5,
      windows: [{ windowSeconds: 60, swapCount, swapsPerMinute: swapCount, evidenceEventIds }],
    },
  ],
});

describe("detectTrendSignals", () => {
  it("classifies changes deterministically and preserves evidence", () => {
    const previous: ActivityFeatureResult = {
      schemaVersion: 1,
      asOf: "2026-09-10T13:00:00.000Z",
      features: [
        feature("venue:a", "2026-09-10T13:00:00.000Z", 1, ["a:old"]).features[0]!,
        feature("venue:b", "2026-09-10T13:00:00.000Z", 4, ["b:old"]).features[0]!,
        feature("venue:c", "2026-09-10T13:00:00.000Z", 2, ["c:old"]).features[0]!,
      ],
    };
    const current: ActivityFeatureResult = {
      schemaVersion: 1,
      asOf: "2026-09-10T13:01:00.000Z",
      features: [
        feature("venue:c", "2026-09-10T13:01:00.000Z", 2, ["c:new"]).features[0]!,
        feature("venue:a", "2026-09-10T13:01:00.000Z", 3, ["a:new"]).features[0]!,
        feature("venue:b", "2026-09-10T13:01:00.000Z", 1, ["b:new"]).features[0]!,
        feature("venue:d", "2026-09-10T13:01:00.000Z", 5, ["d:new"]).features[0]!,
      ],
    };

    const result = detectTrendSignals(previous, current, 60, 1);
    expect(result.signals.map((signal) => [signal.activityKey, signal.direction])).toEqual([
      ["venue:a", "RISING"],
      ["venue:b", "FALLING"],
      ["venue:c", "STABLE"],
      ["venue:d", "INSUFFICIENT_HISTORY"],
    ]);
    expect(result.signals[0]).toMatchObject({
      previousSwapCount: 1,
      currentSwapCount: 3,
      deltaSwapCount: 2,
      evidenceEventIds: ["a:new", "a:old"],
    });
  });

  it("rejects an invalid window", () => {
    expect(() =>
      detectTrendSignals(null, feature("venue:a", "2026-09-10T13:00:00.000Z", 1, ["a"]), 0),
    ).toThrow();
  });
});
