import {
  activityFeatureResultSchema,
  trendSignalResultSchema,
  type ActivityFeatureResult,
  type TrendSignalResult,
} from "@lattice/contracts";

export function detectTrendSignals(
  previousInput: ActivityFeatureResult | null,
  currentInput: ActivityFeatureResult,
  windowSeconds: number,
  minDeltaSwapCount = 1,
): TrendSignalResult {
  const current = activityFeatureResultSchema.parse(currentInput);
  const previous = previousInput === null ? null : activityFeatureResultSchema.parse(previousInput);
  if (!Number.isSafeInteger(windowSeconds) || windowSeconds <= 0) {
    throw new Error("Trend window must be a positive safe integer");
  }
  if (!Number.isSafeInteger(minDeltaSwapCount) || minDeltaSwapCount <= 0) {
    throw new Error("Minimum trend delta must be a positive safe integer");
  }

  const previousByKey = new Map(
    previous?.features.map((feature) => [feature.activityKey, feature]) ?? [],
  );
  const signals = current.features
    .map((feature) => {
      const currentWindow = feature.windows.find(
        (candidate) => candidate.windowSeconds === windowSeconds,
      );
      const previousFeature = previousByKey.get(feature.activityKey);
      const previousWindow = previousFeature?.windows.find(
        (candidate) => candidate.windowSeconds === windowSeconds,
      );
      if (!currentWindow || !previousWindow) {
        return {
          activityKey: feature.activityKey,
          direction: "INSUFFICIENT_HISTORY" as const,
          windowSeconds,
          previousSwapCount: previousWindow?.swapCount ?? null,
          currentSwapCount: currentWindow?.swapCount ?? null,
          deltaSwapCount: null,
          currentRecencySeconds: feature.recencySeconds,
          evidenceEventIds: currentWindow?.evidenceEventIds ?? [],
        };
      }

      const deltaSwapCount = currentWindow.swapCount - previousWindow.swapCount;
      return {
        activityKey: feature.activityKey,
        direction:
          deltaSwapCount >= minDeltaSwapCount
            ? ("RISING" as const)
            : deltaSwapCount <= -minDeltaSwapCount
              ? ("FALLING" as const)
              : ("STABLE" as const),
        windowSeconds,
        previousSwapCount: previousWindow.swapCount,
        currentSwapCount: currentWindow.swapCount,
        deltaSwapCount,
        currentRecencySeconds: feature.recencySeconds,
        evidenceEventIds: [
          ...new Set([...previousWindow.evidenceEventIds, ...currentWindow.evidenceEventIds]),
        ].sort(),
      };
    })
    .sort((left, right) => left.activityKey.localeCompare(right.activityKey));

  return trendSignalResultSchema.parse({
    schemaVersion: 1,
    previousSnapshotAsOf: previous?.asOf ?? null,
    currentSnapshotAsOf: current.asOf,
    windowSeconds,
    minDeltaSwapCount,
    signals,
  });
}
