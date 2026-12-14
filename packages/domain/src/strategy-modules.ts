import { buildPaperSignals, type PaperOpportunityCandidate, type PaperStrategySignal } from "./paper-strategy.js";

export interface ScoredCandidate extends PaperOpportunityCandidate {
  score: number;
}

export interface StrategyModule {
  id: "trend-follow-v1" | "token-copy-v1" | "nft-copy-v1" | "nft-mint-v1" | "trend-gem-v1" | "lp-yield-v1";
  enabled: boolean;
  minScore: number;
  buildSignals(candidates: readonly ScoredCandidate[], marketByActivity: Record<string, string>, referencePriceByMarket: Record<string, string>): PaperStrategySignal[];
}

export function createTrendFollowV1(enabled = true): StrategyModule {
  return {
    id: "trend-follow-v1",
    enabled,
    minScore: 75,
    buildSignals(candidates, marketByActivity, referencePriceByMarket) {
      if (!this.enabled) return [];
      return buildPaperSignals(
        candidates.filter((candidate) => candidate.score >= this.minScore),
        marketByActivity,
        "1",
        referencePriceByMarket,
        100,
      );
    },
  };
}

export const trendFollowV1 = createTrendFollowV1();

export function createTokenCopyV1(enabled = true): StrategyModule {
  return {
    id: "token-copy-v1",
    enabled,
    minScore: 70,
    buildSignals(candidates, marketByActivity, referencePriceByMarket) {
      if (!this.enabled) return [];
      return buildPaperSignals(
        candidates.filter((candidate) => candidate.score >= this.minScore && candidate.activityKey.startsWith("wallet:")),
        marketByActivity,
        "1",
        referencePriceByMarket,
        75,
      );
    },
  };
}

export const tokenCopyV1 = createTokenCopyV1();

export function createNftCopyV1(enabled = true): StrategyModule {
  return {
    id: "nft-copy-v1",
    enabled,
    minScore: 70,
    buildSignals(candidates, marketByActivity, referencePriceByMarket) {
      if (!this.enabled) return [];
      return buildPaperSignals(
        candidates.filter((candidate) => candidate.score >= this.minScore && candidate.activityKey.startsWith("nft-wallet:")),
        marketByActivity,
        "1",
        referencePriceByMarket,
        100,
      );
    },
  };
}

export const nftCopyV1 = createNftCopyV1();

export function createNftMintV1(enabled = true): StrategyModule {
  return {
    id: "nft-mint-v1",
    enabled,
    minScore: 75,
    buildSignals(candidates, marketByActivity, referencePriceByMarket) {
      if (!this.enabled) return [];
      return buildPaperSignals(
        candidates.filter((candidate) => candidate.score >= this.minScore && candidate.activityKey.startsWith("nft-mint:")),
        marketByActivity,
        "1",
        referencePriceByMarket,
        150,
      );
    },
  };
}

export const nftMintV1 = createNftMintV1();

export function createTrendGemV1(enabled = true): StrategyModule {
  return {
    id: "trend-gem-v1",
    enabled,
    minScore: 80,
    buildSignals(candidates, marketByActivity, referencePriceByMarket) {
      if (!this.enabled) return [];
      return buildPaperSignals(
        candidates.filter((candidate) => candidate.score >= this.minScore && candidate.activityKey.startsWith("gem:")),
        marketByActivity,
        "1",
        referencePriceByMarket,
        100,
      );
    },
  };
}

export const trendGemV1 = createTrendGemV1();

export function createLpYieldV1(enabled = true): StrategyModule {
  return {
    id: "lp-yield-v1",
    enabled,
    minScore: 75,
    buildSignals(candidates, marketByActivity, referencePriceByMarket) {
      if (!this.enabled) return [];
      return buildPaperSignals(
        candidates.filter((candidate) => candidate.score >= this.minScore && candidate.activityKey.startsWith("lp-yield:")),
        marketByActivity,
        "1",
        referencePriceByMarket,
        50,
      );
    },
  };
}

export const lpYieldV1 = createLpYieldV1();
