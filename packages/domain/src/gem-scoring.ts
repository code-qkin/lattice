export interface TokenGemInput {
  asset: string;
  trendScore: number;
  activityScore: number;
  liquidityScore: number;
  propagation: boolean;
  riskApproved: boolean;
  evidenceEventIds: string[];
}

export interface TokenGemScore {
  asset: string;
  score: number;
  stage: "EARLY" | "CONFIRMING" | "REJECTED";
  riskApproved: boolean;
  evidenceEventIds: string[];
}

export function scoreTokenGems(inputs: readonly TokenGemInput[]): TokenGemScore[] {
  return [...inputs].sort((a, b) => a.asset.localeCompare(b.asset)).map((input) => {
    for (const value of [input.trendScore, input.activityScore, input.liquidityScore])
      if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error("component scores must be 0-100 integers");
    const score = Math.min(100, Math.floor(input.trendScore * 0.4 + input.activityScore * 0.3 + input.liquidityScore * 0.2 + (input.propagation ? 10 : 0)));
    const stage = !input.riskApproved ? "REJECTED" : score >= 75 ? "CONFIRMING" : score >= 50 ? "EARLY" : "REJECTED";
    return { asset: input.asset, score: stage === "REJECTED" ? 0 : score, stage, riskApproved: input.riskApproved, evidenceEventIds: [...new Set(input.evidenceEventIds)].sort() };
  });
}
