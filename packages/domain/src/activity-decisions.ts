import {
  activityDecisionPolicySchema,
  activityDecisionResultSchema,
  activityFeatureResultSchema,
  type ActivityDecisionPolicy,
  type ActivityDecisionResult,
  type ActivityFeatureResult,
} from "@lattice/contracts";

export function evaluateActivityDecisions(
  input: ActivityFeatureResult,
  policyInput: ActivityDecisionPolicy,
): ActivityDecisionResult {
  const snapshot = activityFeatureResultSchema.parse(input);
  const policy = activityDecisionPolicySchema.parse(policyInput);

  const result = {
    schemaVersion: 1 as const,
    sourceSnapshotAsOf: snapshot.asOf,
    policy,
    decisions: [...snapshot.features]
      .sort((left, right) => left.activityKey.localeCompare(right.activityKey))
      .map((feature) => {
        const window = feature.windows.find(
          (candidate) => candidate.windowSeconds === policy.windowSeconds,
        );
        const reasonCodes = window
          ? [
              ...(window.swapCount < policy.minSwapCount
                ? (["INSUFFICIENT_ACTIVITY"] as const)
                : []),
              ...(feature.recencySeconds > policy.maxRecencySeconds
                ? (["STALE_ACTIVITY"] as const)
                : []),
            ]
          : (["WINDOW_UNAVAILABLE"] as const);
        const watch = reasonCodes.length === 0;

        return {
          activityKey: feature.activityKey,
          decision: watch ? ("WATCH" as const) : ("IGNORE" as const),
          reasonCodes: watch ? (["ACTIVITY_THRESHOLD_MET"] as const) : reasonCodes,
          evaluatedMetrics: {
            windowSeconds: policy.windowSeconds,
            swapCount: window?.swapCount ?? null,
            swapsPerMinute: window?.swapsPerMinute ?? null,
            recencySeconds: feature.recencySeconds,
          },
          evidenceEventIds: window?.evidenceEventIds ?? [],
        };
      }),
  };

  return activityDecisionResultSchema.parse(result);
}
