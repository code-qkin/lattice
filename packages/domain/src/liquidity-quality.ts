import type { LiquidityActivity } from "./liquidity-activity.js";
export interface LiquidityQuality {
  activityKey: string;
  status: "SUPPORTIVE" | "NEUTRAL" | "WITHDRAWAL";
  score: number;
  netLiquidityDelta: string;
  evidenceEventIds: string[];
}
export function scoreLiquidityQuality(
  activities: readonly LiquidityActivity[],
): LiquidityQuality[] {
  return [...activities]
    .sort((a, b) => a.activityKey.localeCompare(b.activityKey))
    .map((activity) => {
      const net = BigInt(activity.netLiquidityDelta);
      const score =
        net > 0n && activity.addCount > activity.removeCount
          ? Math.min(100, 50 + activity.addCount * 10 - activity.removeCount * 5)
          : net < 0n
            ? 0
            : 25;
      return {
        activityKey: activity.activityKey,
        status: score >= 50 ? "SUPPORTIVE" : net < 0n ? "WITHDRAWAL" : "NEUTRAL",
        score,
        netLiquidityDelta: activity.netLiquidityDelta,
        evidenceEventIds: [...activity.evidenceEventIds].sort(),
      };
    });
}
