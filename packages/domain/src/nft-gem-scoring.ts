export interface NftGemInput {
  collection: string;
  salesMomentum: number;
  holderGrowth: number;
  liquidityScore: number;
  concentrationRisk: number;
  riskApproved: boolean;
  evidenceEventIds: string[];
}

export interface NftGemScore {
  collection: string;
  score: number;
  stage: "EARLY" | "CONFIRMING" | "REJECTED";
  riskApproved: boolean;
  evidenceEventIds: string[];
}

export function scoreNftGems(inputs: readonly NftGemInput[]): NftGemScore[] {
  return [...inputs].sort((a, b) => a.collection.localeCompare(b.collection)).map((input) => {
    for (const value of [input.salesMomentum, input.holderGrowth, input.liquidityScore, input.concentrationRisk])
      if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error("NFT gem components must be 0-100 integers");
    const score = Math.max(0, Math.min(100, Math.floor(input.salesMomentum * 0.35 + input.holderGrowth * 0.25 + input.liquidityScore * 0.25 - input.concentrationRisk * 0.15)));
    const stage = !input.riskApproved ? "REJECTED" : score >= 75 ? "CONFIRMING" : score >= 50 ? "EARLY" : "REJECTED";
    return { collection: input.collection, score: stage === "REJECTED" ? 0 : score, stage, riskApproved: input.riskApproved, evidenceEventIds: [...new Set(input.evidenceEventIds)].sort() };
  });
}
