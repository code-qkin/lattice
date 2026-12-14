import {
  activityDecisionResultSchema,
  activityFeatureResultSchema,
  opportunityRankingResultSchema,
  trendSignalResultSchema,
  type ActivityDecisionResult,
  type ActivityFeatureResult,
  type OpportunityRankingResult,
  type TrendSignalResult,
} from "@lattice/contracts";

export function rankActivityOpportunities(
  activityInput: ActivityFeatureResult,
  decisionsInput: ActivityDecisionResult,
  trendsInput: TrendSignalResult,
  rankedAt: string,
): OpportunityRankingResult {
  const activity = activityFeatureResultSchema.parse(activityInput);
  const decisions = activityDecisionResultSchema.parse(decisionsInput);
  const trends = trendSignalResultSchema.parse(trendsInput);
  const decisionByKey = new Map(
    decisions.decisions.map((decision) => [decision.activityKey, decision]),
  );
  const trendByKey = new Map(trends.signals.map((signal) => [signal.activityKey, signal]));

  const opportunities = activity.features
    .map((feature) => {
      const decision = decisionByKey.get(feature.activityKey);
      const trend = trendByKey.get(feature.activityKey);
      const currentWindow = feature.windows.find(
        (window) => window.windowSeconds === decisions.policy.windowSeconds,
      );
      const activityPoints = Math.min(40, (currentWindow?.swapCount ?? 0) * 10);
      const trendPoints = trend?.direction === "RISING" ? 40 : 0;
      const watchPoints = decision?.decision === "WATCH" ? 20 : 0;
      const qualified = decision?.decision === "WATCH" && trend?.direction === "RISING";
      const rejectionReason = qualified
        ? null
        : !currentWindow
          ? ("NO_ACTIVITY_FEATURE" as const)
          : decision?.decision !== "WATCH"
            ? ("NOT_WATCHED" as const)
            : ("NOT_RISING" as const);

      return {
        activityKey: feature.activityKey,
        opportunityType: "ACTIVITY" as const,
        status: qualified ? ("CANDIDATE" as const) : ("REJECTED" as const),
        score: qualified ? Math.min(100, activityPoints + trendPoints + watchPoints) : 0,
        scoreComponents: { activityPoints, trendPoints, watchPoints },
        rejectionReason,
        evidenceEventIds: [
          ...new Set([
            ...(currentWindow?.evidenceEventIds ?? []),
            ...(trend?.evidenceEventIds ?? []),
            ...(decision?.evidenceEventIds ?? []),
          ]),
        ].sort(),
      };
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.activityKey.localeCompare(right.activityKey),
    );

  return opportunityRankingResultSchema.parse({
    schemaVersion: 1,
    sourceSnapshotAsOf: activity.asOf,
    rankedAt,
    opportunities,
  });
}
