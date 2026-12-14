import type { WalletScore } from "./wallet-scoring.js";

export interface WalletCohort {
  cohort: "HIGH_CONVICTION" | "WATCH" | "REJECTED";
  wallets: string[];
  count: number;
}

export function groupWalletCohorts(scores: readonly WalletScore[]): WalletCohort[] {
  const groups: Record<WalletCohort["cohort"], string[]> = { HIGH_CONVICTION: [], WATCH: [], REJECTED: [] };
  for (const score of scores) {
    const cohort = score.copyable && score.score >= 70 ? "HIGH_CONVICTION" : score.score >= 40 ? "WATCH" : "REJECTED";
    groups[cohort].push(score.wallet);
  }
  return (Object.keys(groups) as WalletCohort["cohort"][]).map((cohort) => ({ cohort, wallets: groups[cohort].sort(), count: groups[cohort].length }));
}
