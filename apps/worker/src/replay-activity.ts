import type {
  ActivityDecisionPolicy,
  ActivityDecisionResult,
  ActivityFeatureResult,
  EventEnvelope,
  IngestionResult,
} from "@lattice/contracts";
import {
  aggregateLiquidityActivity,
  identifyLiquidityActivityOpportunities,
  detectTrendSignals,
  evaluateActivityDecisions,
  rankActivityOpportunities,
  type ActivityFeatureOptions,
  detectPropagation,
  type PropagationObservation,
  scoreLiquidityQuality,
  detectWalletRotations,
  eventToWalletRotationTrade,
  type WalletRotationSnapshot,
} from "@lattice/domain";
import type { PaperTradingSession } from "@lattice/domain";
import type { PaperReplayStep } from "@lattice/domain";
import { runPaperReplay } from "@lattice/domain";

export interface PaperPortfolioSnapshotWriter {
  saveSnapshot(input: {
    asOf: string;
    cash: string;
    positions: Record<string, string>;
    tradeHistory: Array<{ intentId: string; status: "APPLIED" | "REJECTED"; reason: string }>;
  }): Promise<boolean>;
}

export async function persistPaperSessionSnapshot(
  session: PaperTradingSession,
  asOf: string,
  writer: PaperPortfolioSnapshotWriter,
): Promise<boolean> {
  return writer.saveSnapshot(session.snapshotRecord(asOf));
}

export async function runAndPersistPaperTrade(
  session: PaperTradingSession,
  intent: import("@lattice/domain").PaperExecutionIntent & { market: string },
  quote: import("@lattice/domain").PaperMarketQuote,
  asOf: string,
  riskPolicy: import("@lattice/domain").PaperRiskPolicy,
  writer: PaperPortfolioSnapshotWriter,
) {
  const result = session.execute(intent, quote);
  const persisted = await persistPaperSessionSnapshot(session, asOf, writer);
  return { result, persisted };
}

export interface PaperPerformanceSnapshotWriter {
  saveSnapshot(input: {
    asOf: string;
    startEquity: string;
    endEquity: string;
    netChange: string;
    maxDrawdown: string;
    profitableSteps: number;
    losingSteps: number;
  }): Promise<boolean>;
}

export async function runAndPersistPaperReplay(
  session: PaperTradingSession,
  initialCash: string,
  steps: readonly PaperReplayStep[],
  riskPolicy: import("@lattice/domain").PaperRiskPolicy,
  writer: PaperPerformanceSnapshotWriter,
) {
  const replay = runPaperReplay(session, initialCash, steps, riskPolicy);
  const asOf = steps.at(-1)?.asOf ?? new Date().toISOString();
  const inserted = await writer.saveSnapshot({ asOf, ...replay.summary });
  return { inserted, replay };
}

export interface ReplayLiquidityReader {
  listReplayLiquidityEvents(toInclusive: string): Promise<EventEnvelope[]>;
}

export interface ReplayLiquidityWriter {
  saveSnapshot(snapshot: {
    schemaVersion: 1;
    asOf: string;
    opportunities: ReturnType<typeof identifyLiquidityActivityOpportunities>;
  }): Promise<boolean>;
}

export async function runReplayLiquidityAfterProcessedEvent(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  event: EventEnvelope,
  result: IngestionResult,
  reader: ReplayLiquidityReader,
  writer: ReplayLiquidityWriter,
) {
  if (mode !== "REPLAY" || !["LIQUIDITY_ADDED", "LIQUIDITY_REMOVED"].includes(event.eventType))
    return null;
  if (!result.accepted && !result.duplicate) return null;
  const events = await reader.listReplayLiquidityEvents(event.chainTimestamp ?? event.receivedAt);
  const activities = aggregateLiquidityActivity(events);
  const opportunities = identifyLiquidityActivityOpportunities(activities);
  const quality = scoreLiquidityQuality(activities);
  const snapshot = {
    schemaVersion: 1 as const,
    asOf: event.chainTimestamp ?? event.receivedAt,
    opportunities,
    quality,
  };
  return { inserted: await writer.saveSnapshot(snapshot), snapshot };
}

export interface ReplayPropagationReader {
  listPropagationObservations(asOf: string): Promise<PropagationObservation[]>;
}

export interface ReplayPropagationWriter {
  saveSnapshot(snapshot: {
    schemaVersion: 1;
    asOf: string;
    signals: ReturnType<typeof detectPropagation>;
  }): Promise<boolean>;
}

export async function runReplayPropagationAfterProcessedEvent(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  event: EventEnvelope,
  result: IngestionResult,
  reader: ReplayPropagationReader,
  writer: ReplayPropagationWriter,
) {
  if (mode !== "REPLAY" || event.eventType !== "SWAP") return null;
  if (!result.accepted && !result.duplicate) return null;
  const asOf = event.chainTimestamp ?? event.receivedAt;
  const signals = detectPropagation(await reader.listPropagationObservations(asOf));
  const snapshot = { schemaVersion: 1 as const, asOf, signals };
  return { inserted: await writer.saveSnapshot(snapshot), snapshot };
}

export interface ReplayRotationReader {
  listReplaySwaps(fromInclusive: string, toInclusive: string): Promise<EventEnvelope[]>;
}

export interface ReplayRotationWriter {
  saveSnapshot(snapshot: WalletRotationSnapshot): Promise<boolean>;
}

export async function runReplayRotationsAfterProcessedSwap(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  event: EventEnvelope,
  result: IngestionResult,
  reader: ReplayRotationReader,
  writer: ReplayRotationWriter,
): Promise<{ inserted: boolean; snapshot: WalletRotationSnapshot } | null> {
  if (mode !== "REPLAY" || event.eventType !== "SWAP") return null;
  if (!result.accepted && !result.duplicate) return null;
  const asOf = event.chainTimestamp ?? event.receivedAt;
  const from = new Date(Date.parse(asOf) - 300_000).toISOString();
  const trades = (await reader.listReplaySwaps(from, asOf))
    .map(eventToWalletRotationTrade)
    .filter((trade): trade is NonNullable<typeof trade> => trade !== null);
  const snapshot: WalletRotationSnapshot = {
    schemaVersion: 1,
    asOf,
    rotations: detectWalletRotations(trades, { windowSeconds: 300, asOf }),
  };
  return { inserted: await writer.saveSnapshot(snapshot), snapshot };
}

export interface ReplayActivityJob {
  run(options: ActivityFeatureOptions): Promise<{
    inserted: boolean;
    snapshot: ActivityFeatureResult;
  }>;
}

export interface ReplayDecisionWriter {
  saveSnapshot(snapshot: ActivityDecisionResult): Promise<boolean>;
}

export interface ReplayTrendWriter {
  saveSnapshot(snapshot: import("@lattice/contracts").TrendSignalResult): Promise<boolean>;
}

export interface ReplayOpportunityWriter {
  saveSnapshot(snapshot: import("@lattice/contracts").OpportunityRankingResult): Promise<boolean>;
}

export async function runReplayActivityAfterProcessedSwap(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  event: EventEnvelope,
  result: IngestionResult,
  job: ReplayActivityJob,
): Promise<{ inserted: boolean; snapshot: ActivityFeatureResult } | null> {
  if (mode !== "REPLAY" || event.eventType !== "SWAP") return null;
  if (!result.accepted && !result.duplicate) return null;

  const outcome = await job.run({
    asOf: event.chainTimestamp ?? event.receivedAt,
    windowSeconds: [60, 300],
  });
  return outcome;
}

export async function runReplayDecisionAfterActivity(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  activity: { snapshot: ActivityFeatureResult } | null,
  writer: ReplayDecisionWriter,
  policy: ActivityDecisionPolicy,
): Promise<{ inserted: boolean; result: ActivityDecisionResult } | null> {
  if (mode !== "REPLAY" || activity === null) return null;
  const result = evaluateActivityDecisions(activity.snapshot, policy);
  const inserted = await writer.saveSnapshot(result);
  return { inserted, result };
}

export async function runReplayTrendAfterActivity(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  previous: ActivityFeatureResult | null,
  current: { snapshot: ActivityFeatureResult } | null,
  writer: ReplayTrendWriter,
): Promise<{
  inserted: boolean;
  result: import("@lattice/contracts").TrendSignalResult;
} | null> {
  if (mode !== "REPLAY" || current === null) return null;
  const result = detectTrendSignals(previous, current.snapshot, 60, 1);
  const inserted = await writer.saveSnapshot(result);
  return { inserted, result };
}

export async function runReplayOpportunityAfterSignals(
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN",
  activity: { snapshot: ActivityFeatureResult } | null,
  decisions: { result: ActivityDecisionResult } | null,
  trends: { result: import("@lattice/contracts").TrendSignalResult } | null,
  writer: ReplayOpportunityWriter,
): Promise<{
  inserted: boolean;
  result: import("@lattice/contracts").OpportunityRankingResult;
} | null> {
  if (mode !== "REPLAY" || activity === null || decisions === null || trends === null) return null;
  const result = rankActivityOpportunities(
    activity.snapshot,
    decisions.result,
    trends.result,
    activity.snapshot.asOf,
  );
  const inserted = await writer.saveSnapshot(result);
  return { inserted, result };
}
