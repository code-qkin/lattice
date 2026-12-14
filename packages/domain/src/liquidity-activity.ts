import {
  eventEnvelopeSchema,
  normalizedEvmLiquidityPayloadSchema,
  type EventEnvelope,
} from "@lattice/contracts";

export interface LiquidityActivity {
  activityKey: string;
  poolAddress: string;
  addCount: number;
  removeCount: number;
  netLiquidityDelta: string;
  evidenceEventIds: string[];
}

export interface LiquidityOpportunity {
  activityKey: string;
  status: "CANDIDATE" | "REJECTED";
  reason: "POSITIVE_NET_LIQUIDITY" | "NO_POSITIVE_NET_LIQUIDITY";
  evidenceEventIds: string[];
}

export function aggregateLiquidityActivity(inputs: readonly EventEnvelope[]): LiquidityActivity[] {
  const groups = new Map<string, LiquidityActivity>();
  for (const input of inputs) {
    const event = eventEnvelopeSchema.parse(input);
    if (
      event.ecosystem !== "EVM" ||
      !["LIQUIDITY_ADDED", "LIQUIDITY_REMOVED"].includes(event.eventType)
    ) {
      throw new Error(`Liquidity activity requires EVM liquidity events: ${event.eventId}`);
    }
    const payload = normalizedEvmLiquidityPayloadSchema.parse(event.payload);
    const activityKey = `evm:${event.chainId}:pool:${payload.poolAddress}`;
    const current = groups.get(activityKey) ?? {
      activityKey,
      poolAddress: payload.poolAddress,
      addCount: 0,
      removeCount: 0,
      netLiquidityDelta: "0",
      evidenceEventIds: [],
    };
    const delta =
      BigInt(payload.liquidityDelta) * (event.eventType === "LIQUIDITY_REMOVED" ? -1n : 1n);
    current.netLiquidityDelta = (BigInt(current.netLiquidityDelta) + delta).toString();
    if (event.eventType === "LIQUIDITY_ADDED") current.addCount += 1;
    else current.removeCount += 1;
    current.evidenceEventIds.push(event.eventId);
    groups.set(activityKey, current);
  }
  return [...groups.values()].sort((left, right) =>
    left.activityKey.localeCompare(right.activityKey),
  );
}

export function identifyLiquidityActivityOpportunities(
  activities: readonly LiquidityActivity[],
): LiquidityOpportunity[] {
  return [...activities]
    .sort((left, right) => left.activityKey.localeCompare(right.activityKey))
    .map((activity) => {
      const candidate =
        BigInt(activity.netLiquidityDelta) > 0n && activity.addCount > activity.removeCount;
      return {
        activityKey: activity.activityKey,
        status: candidate ? ("CANDIDATE" as const) : ("REJECTED" as const),
        reason: candidate
          ? ("POSITIVE_NET_LIQUIDITY" as const)
          : ("NO_POSITIVE_NET_LIQUIDITY" as const),
        evidenceEventIds: [...activity.evidenceEventIds].sort(),
      };
    });
}
