export interface LiquidityYieldInput {
  activityKey: string;
  feeBps: number;
  elapsedSeconds: number;
  evidenceEventIds: string[];
}

export interface LiquidityYieldEstimate {
  activityKey: string;
  feeBps: number;
  annualizedFeeBps: number;
  elapsedSeconds: number;
  evidenceEventIds: string[];
}

export function estimateLiquidityYield(input: LiquidityYieldInput): LiquidityYieldEstimate {
  if (!input.activityKey || !Number.isInteger(input.feeBps) || input.feeBps < 0)
    throw new Error("activityKey and non-negative integer feeBps are required");
  if (!Number.isInteger(input.elapsedSeconds) || input.elapsedSeconds <= 0)
    throw new Error("elapsedSeconds must be a positive integer");
  const annualizedFeeBps = Math.floor((input.feeBps * 31_536_000) / input.elapsedSeconds);
  return {
    activityKey: input.activityKey,
    feeBps: input.feeBps,
    annualizedFeeBps,
    elapsedSeconds: input.elapsedSeconds,
    evidenceEventIds: [...new Set(input.evidenceEventIds)].sort(),
  };
}
