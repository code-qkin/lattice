export interface ResearchThesis {
  opportunityKey: string;
  thesis: string;
  catalysts: string[];
  risks: string[];
  evidenceEventIds: string[];
  confidence: number;
  model: string;
  generatedAt: string;
}

export interface DeterministicResearchInput {
  opportunityKey: string;
  trendScore: number;
  activityScore: number;
  liquidityScore: number;
  crossChainPropagation: boolean;
  evidenceEventIds: readonly string[];
  generatedAt: string;
}

export interface ResearchSnapshot {
  schemaVersion: 1;
  asOf: string;
  theses: ResearchThesis[];
}

export function buildDeterministicResearchThesis(input: DeterministicResearchInput): ResearchThesis {
  const scores = [input.trendScore, input.activityScore, input.liquidityScore];
  if (scores.some((score) => !Number.isFinite(score) || score < 0 || score > 100)) throw new Error("research scores must be between 0 and 100");
  const confidence = Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
  return validateResearchThesis({
    opportunityKey: input.opportunityKey,
    thesis: `${input.opportunityKey} shows a ${confidence >= 70 ? "promising" : "mixed"} evidence profile, but this is an observation rather than a trade recommendation.`,
    catalysts: [input.trendScore >= 70 ? "trend strength is elevated" : "trend confirmation is limited", input.activityScore >= 70 ? "recent activity is elevated" : "activity is not yet decisive", input.crossChainPropagation ? "signal observed across ecosystems" : "signal remains single-ecosystem"],
    risks: [input.liquidityScore < 60 ? "liquidity quality is below the preferred threshold" : "liquidity can change quickly", "observed activity does not guarantee continuation", "paper validation is required before any execution"],
    evidenceEventIds: [...input.evidenceEventIds],
    confidence,
    model: "deterministic-research-v1",
    generatedAt: input.generatedAt,
  });
}

export function validateResearchThesis(thesis: ResearchThesis): ResearchThesis {
  if (!thesis.opportunityKey || !thesis.thesis || !thesis.model || !thesis.generatedAt)
    throw new Error("thesis identity, text, model, and timestamp are required");
  if (!Number.isInteger(thesis.confidence) || thesis.confidence < 0 || thesis.confidence > 100)
    throw new Error("confidence must be an integer from 0 to 100");
  if (!thesis.evidenceEventIds.length) throw new Error("at least one evidence event is required");
  return {
    ...thesis,
    catalysts: [...new Set(thesis.catalysts)],
    risks: [...new Set(thesis.risks)],
    evidenceEventIds: [...new Set(thesis.evidenceEventIds)].sort(),
  };
}
