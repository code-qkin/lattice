import {
  eventEnvelopeSchema,
  supportedReplayEventEnvelopeSchema,
  type ActivityDecisionResult,
  type TrendSignalResult,
  type OpportunityRankingResult,
  type ActivityFeatureResult,
  type ServiceHealth,
} from "@lattice/contracts";
import type { EventBus } from "@lattice/event-bus";
import { evmChainProfiles } from "@lattice/domain";
import { createMetrics } from "@lattice/observability";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";

export interface DashboardRepository {
  listRecentEvents(
    limit: number,
    ecosystem?: "EVM" | "SOLANA",
    scope?: "REAL" | "REPLAY",
  ): Promise<
    Array<{
      eventId: string;
      chainId: string;
      ecosystem: "EVM" | "SOLANA";
      eventType: string;
      source: string;
      receivedAt: string;
      chainTimestamp: string | null;
      blockNumberOrSlot: string | null;
      providerLatencyMs: number | null;
    }>
  >;
  listProviderActivity(): Promise<
    Array<{
      providerId: string;
      chainId: string;
      ecosystem: "EVM" | "SOLANA";
      eventsSeen: number;
      averageLatencyMs: number | null;
      lastSeenAt: string;
    }>
  >;
}

export interface ProviderHealthRecord {
  providerId: string;
  chainId: string;
  ecosystem: "EVM" | "SOLANA";
  latencyEwmaMs: number;
  successes: number;
  failures: number;
  consecutiveFailures: number;
  headLag: number;
  wsConnected: boolean;
  status: "healthy" | "degraded" | "down" | "stale";
  score: number;
  observedAt: string;
}

export interface ProviderHealthRepository {
  listProviderHealth(): Promise<ProviderHealthRecord[]>;
}

export interface ActivityFeatureReader {
  latestSnapshot(): Promise<ActivityFeatureResult | null>;
}

export interface ActivityDecisionReader {
  latestSnapshot(): Promise<ActivityDecisionResult | null>;
}

export interface TrendSignalReader {
  latestSnapshot(): Promise<TrendSignalResult | null>;
}

export interface OpportunityRankingReader {
  latestSnapshot(): Promise<OpportunityRankingResult | null>;
}

export interface LiquidityOpportunityReader {
  latestSnapshot(): Promise<{
    schemaVersion: 1;
    asOf: string;
    opportunities: Array<{
      activityKey: string;
      status: "CANDIDATE" | "REJECTED";
      reason: "POSITIVE_NET_LIQUIDITY" | "NO_POSITIVE_NET_LIQUIDITY";
      evidenceEventIds: string[];
    }>;
    quality?: Array<{
      activityKey: string;
      status: "SUPPORTIVE" | "NEUTRAL" | "WITHDRAWAL";
      score: number;
      netLiquidityDelta: string;
      evidenceEventIds: string[];
    }>;
  } | null>;
}
export interface PaperPortfolioReader {
  latestSnapshot(): Promise<{
    asOf: string;
    cash: string;
    positions: Record<string, string>;
    tradeHistory: Array<{ intentId: string; status: "APPLIED" | "REJECTED"; reason: string }>;
  } | null>;
}
export interface PaperPerformanceReader {
  latestSnapshot(): Promise<{
    asOf: string;
    startEquity: string;
    endEquity: string;
    netChange: string;
    maxDrawdown: string;
    profitableSteps: number;
    losingSteps: number;
  } | null>;
  recentSnapshots?(limit: number): Promise<Array<{
    asOf: string;
    startEquity: string;
    endEquity: string;
    netChange: string;
    maxDrawdown: string;
    profitableSteps: number;
    losingSteps: number;
    strategyId?: string;
    strategyVersion?: number;
    gate?: "PASS" | "FAIL";
  }>>;
}
export interface PropagationReader {
  latestSnapshot(): Promise<{
    schemaVersion: 1;
    asOf: string;
    signals: Array<{
      correlationKey: string;
      status: "PROPAGATING" | "SINGLE_ECOSYSTEM";
      ecosystems: string[];
      evidenceEventIds: string[];
    }>;
  } | null>;
}
export interface WalletScoreReader {
  latestSnapshot(): Promise<{ schemaVersion: 1; asOf: string; wallets: Array<{ wallet: string; score: number; winRateBps: number; realizedPnl: string; copyable: boolean; evidenceEventIds: string[] }>; cohorts?: Array<{ cohort: "HIGH_CONVICTION" | "WATCH" | "REJECTED"; wallets: string[]; count: number }> } | null>;
}
export interface GemReader { latestSnapshot(): Promise<{ schemaVersion: 1; asOf: string; tokenGems: unknown[]; nftGems: unknown[] } | null>; }
export interface WalletRotationReader { latestSnapshot(): Promise<import("@lattice/domain").WalletRotationSnapshot | null>; }
export interface ResearchReader { latestSnapshot(): Promise<import("@lattice/domain").ResearchSnapshot | null>; }
export interface TestnetExecutionAuditReader { latest(): Promise<Record<string, unknown> | null>; }
export interface ManagedWalletReader { list(): Promise<import("@lattice/domain").ManagedWallet[]>; revoke?(walletId: string): Promise<boolean>; }
export interface SystemHealthReader { latestSnapshot(): Promise<import("@lattice/database").SystemHealthSnapshot | null>; }

export interface RuntimeStatus {
  mode: "REPLAY" | "RESEARCH" | "PROOF_RUN";
  proofRunEnabled: boolean;
  feedsEnabled: boolean;
  executionEnabled: false;
}

const safeRuntimeStatus: RuntimeStatus = {
  mode: "RESEARCH",
  proofRunEnabled: false,
  feedsEnabled: false,
  executionEnabled: false,
};

const emptyProviderHealthRepository: ProviderHealthRepository = {
  async listProviderHealth() {
    return [];
  },
};

const emptyDashboardRepository: DashboardRepository = {
  async listRecentEvents() {
    return [];
  },
  async listProviderActivity() {
    return [];
  },
};

const emptyActivityFeatureReader: ActivityFeatureReader = {
  async latestSnapshot() {
    return null;
  },
};

const emptyActivityDecisionReader: ActivityDecisionReader = {
  async latestSnapshot() {
    return null;
  },
};

const emptyTrendSignalReader: TrendSignalReader = {
  async latestSnapshot() {
    return null;
  },
};

const emptyOpportunityRankingReader: OpportunityRankingReader = {
  async latestSnapshot() {
    return null;
  },
};
const emptyLiquidityOpportunityReader: LiquidityOpportunityReader = {
  async latestSnapshot() {
    return null;
  },
};
const emptyPaperPortfolioReader: PaperPortfolioReader = {
  async latestSnapshot() {
    return null;
  },
};
const emptyPaperPerformanceReader: PaperPerformanceReader = {
  async latestSnapshot() {
    return null;
  },
  async recentSnapshots() {
    return [];
  },
};
const emptyPropagationReader: PropagationReader = { async latestSnapshot() { return null; } };
const emptyWalletScoreReader: WalletScoreReader = { async latestSnapshot() { return null; } };
const emptyGemReader: GemReader = { async latestSnapshot() { return null; } };
const emptyWalletRotationReader: WalletRotationReader = { async latestSnapshot() { return null; } };
const emptyResearchReader: ResearchReader = { async latestSnapshot() { return null; } };
const emptyTestnetExecutionAuditReader: TestnetExecutionAuditReader = { async latest() { return null; } };
const emptyManagedWalletReader: ManagedWalletReader = { async list() { return []; } };
const emptySystemHealthReader: SystemHealthReader = { async latestSnapshot() { return null; } };

const eventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  ecosystem: z.enum(["EVM", "SOLANA"]).optional(),
  scope: z.enum(["REAL", "REPLAY"]).optional(),
});

const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  ecosystem: z.enum(["EVM", "SOLANA"]).optional(),
});

export function buildServer(
  eventBus: EventBus,
  logLevel = "info",
  dashboardRepository: DashboardRepository = emptyDashboardRepository,
  providerHealthRepository: ProviderHealthRepository = emptyProviderHealthRepository,
  runtimeStatus: RuntimeStatus = safeRuntimeStatus,
  activityFeatureReader: ActivityFeatureReader = emptyActivityFeatureReader,
  activityDecisionReader: ActivityDecisionReader = emptyActivityDecisionReader,
  trendSignalReader: TrendSignalReader = emptyTrendSignalReader,
  opportunityRankingReader: OpportunityRankingReader = emptyOpportunityRankingReader,
  liquidityOpportunityReader: LiquidityOpportunityReader = emptyLiquidityOpportunityReader,
  paperPortfolioReader: PaperPortfolioReader = emptyPaperPortfolioReader,
  paperPerformanceReader: PaperPerformanceReader = emptyPaperPerformanceReader,
  propagationReader: PropagationReader = emptyPropagationReader,
  walletScoreReader: WalletScoreReader = emptyWalletScoreReader,
  gemReader: GemReader = emptyGemReader,
  walletRotationReader: WalletRotationReader = emptyWalletRotationReader,
  researchReader: ResearchReader = emptyResearchReader,
  testnetExecutionAuditReader: TestnetExecutionAuditReader = emptyTestnetExecutionAuditReader,
  managedWalletReader: ManagedWalletReader = emptyManagedWalletReader,
  systemHealthReader: SystemHealthReader = emptySystemHealthReader,
): FastifyInstance {
  const metrics = createMetrics("api");
  const app = Fastify({
    logger: {
      level: logLevel,
      base: { service: "api" },
      redact: ["privateKey", "seedPhrase", "mnemonic", "authorization", "*.privateKey"],
    },
  });

  app.get(
    "/health",
    async (): Promise<ServiceHealth> => ({
      service: "api",
      status: "ok",
      checkedAt: new Date().toISOString(),
      version: "0.1.0",
      mode: runtimeStatus.mode,
      proofRunEnabled: runtimeStatus.proofRunEnabled,
      feedsEnabled: runtimeStatus.feedsEnabled,
      executionEnabled: false,
      dependencies: { eventBus: "ok" },
    }),
  );

  app.get("/metrics", async (_request, reply) => {
    reply.header("content-type", metrics.registry.contentType);
    return metrics.registry.metrics();
  });

  app.post("/api/v1/events", async (request, reply) => {
    const result = eventEnvelopeSchema.safeParse(request.body);
    if (!result.success) {
      reply.code(400);
      return {
        error: "INVALID_EVENT_ENVELOPE",
        issues: result.error.issues,
      };
    }
    const event = result.data;
    const isLoopback =
      request.ip === "127.0.0.1" || request.ip === "::1" || request.ip === "::ffff:127.0.0.1";
    if (
      runtimeStatus.mode !== "REPLAY" ||
      !isLoopback ||
      !(event.source === "fixture" || event.source.startsWith("replay-"))
    ) {
      reply.code(403);
      return { error: "REPLAY_ONLY" };
    }
    const supportedEvent = supportedReplayEventEnvelopeSchema.safeParse(event);
    if (!supportedEvent.success) {
      reply.code(400);
      return {
        error: "UNSUPPORTED_REPLAY_EVENT",
        issues: supportedEvent.error.issues,
      };
    }
    await eventBus.publish(supportedEvent.data);
    reply.code(202);
    return { eventId: event.eventId, queued: true };
  });

  app.get("/api/v1/dashboard/events", async (request, reply) => {
    const query = eventsQuerySchema.safeParse(request.query);
    if (!query.success) {
      reply.code(400);
      return { error: "INVALID_QUERY", issues: query.error.issues };
    }

    allowLocalDashboard(request.headers.origin, reply);
    const scope = query.data.scope ?? (runtimeStatus.mode === "REPLAY" ? "REPLAY" : "REAL");
    if (scope === "REPLAY" && runtimeStatus.mode !== "REPLAY") {
      reply.code(403);
      return { error: "REPLAY_SCOPE_UNAVAILABLE" };
    }
    const events = await dashboardRepository.listRecentEvents(
      query.data.limit,
      query.data.ecosystem,
      scope,
    );
    return {
      data: events,
      generatedAt: new Date().toISOString(),
      source: scope === "REPLAY" ? "postgres:replay" : "postgres:real",
    };
  });

  app.get("/api/v1/dashboard/providers", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const now = Date.now();
    const activity = await dashboardRepository.listProviderActivity();
    const activityByProvider = new Map(activity.map((provider) => [provider.providerId, provider]));
    const health = await providerHealthRepository.listProviderHealth();
    const providers = health.map((provider) => {
      const winner = activityByProvider.get(provider.providerId);
      const heartbeatAgeMs = Math.max(0, now - Date.parse(provider.observedAt));
      const winAgeMs = winner ? Math.max(0, now - Date.parse(winner.lastSeenAt)) : null;
      return {
        ...provider,
        heartbeatAgeMs,
        eventsSeen: winner?.eventsSeen ?? 0,
        averageLatencyMs: winner?.averageLatencyMs ?? null,
        lastSeenAt: winner?.lastSeenAt ?? null,
        winAgeMs,
        raceStatus:
          winAgeMs === null
            ? "never_won"
            : winAgeMs <= 30_000
              ? "winning"
              : winAgeMs <= 120_000
                ? "recent"
                : "no_recent_win",
      };
    });
    for (const provider of activity) {
      if (providers.some((candidate) => candidate.providerId === provider.providerId)) continue;
      const ageMs = Math.max(0, now - Date.parse(provider.lastSeenAt));
      providers.push({
        ...provider,
        latencyEwmaMs: 0,
        successes: 0,
        failures: 0,
        consecutiveFailures: 0,
        headLag: 0,
        wsConnected: false,
        status: "stale",
        score: 0,
        observedAt: new Date(0).toISOString(),
        heartbeatAgeMs: Number.POSITIVE_INFINITY,
        winAgeMs: ageMs,
        raceStatus: ageMs <= 30_000 ? "winning" : ageMs <= 120_000 ? "recent" : "no_recent_win",
      });
    }
    return { data: providers, generatedAt: new Date().toISOString(), source: "redis+postgres" };
  });

  app.get("/api/v1/chains", async () => ({
    data: evmChainProfiles.map((profile) => ({
      key: profile.key,
      name: profile.name,
      chainId: String(profile.chainId),
      nativeSymbol: profile.nativeSymbol,
      explorerUrl: profile.explorerUrl,
      confirmations: profile.confirmations,
      runtime: "read_only",
    })),
    generatedAt: new Date().toISOString(),
    source: "domain:evm-chain-profiles",
  }));

  app.get("/api/v1/dashboard/chains", async () => {
    const [activity, health] = await Promise.all([
      dashboardRepository.listProviderActivity(),
      providerHealthRepository.listProviderHealth(),
    ]);
    const providers = [...health].map((item) => ({
      ...item,
      eventsSeen: activity.find((candidate) => candidate.providerId === item.providerId)?.eventsSeen ?? 0,
      lastSeenAt: activity.find((candidate) => candidate.providerId === item.providerId)?.lastSeenAt ?? null,
    }));
    return {
      data: evmChainProfiles.map((profile) => {
        const chainId = String(profile.chainId);
        const chainProviders = providers.filter((provider) => provider.chainId === chainId);
        const healthy = chainProviders.some((provider) => provider.status === "healthy");
        const degraded = chainProviders.some((provider) => provider.status === "degraded");
        const stale = chainProviders.length > 0 && chainProviders.every((provider) => provider.status === "stale");
        return {
          key: profile.key,
          name: profile.name,
          chainId,
          nativeSymbol: profile.nativeSymbol,
          runtime: "read_only",
          status: healthy ? "healthy" : degraded ? "degraded" : stale ? "stale" : "not_observed",
          providers: chainProviders,
        };
      }),
      generatedAt: new Date().toISOString(),
      source: "redis+postgres+domain:evm-chain-profiles",
    };
  });

  app.get("/api/v1/intelligence/activity", async (request, reply) => {
    const query = activityQuerySchema.safeParse(request.query);
    if (!query.success) {
      reply.code(400);
      return { error: "INVALID_QUERY", issues: query.error.issues };
    }

    allowLocalDashboard(request.headers.origin, reply);
    const snapshot = await activityFeatureReader.latestSnapshot();
    const features = snapshot?.features
      .filter((feature) => !query.data.ecosystem || feature.ecosystem === query.data.ecosystem)
      .slice(0, query.data.limit);
    return {
      data: snapshot ? { ...snapshot, features } : null,
      generatedAt: new Date().toISOString(),
      source: "postgres:activity-snapshot",
    };
  });

  app.get("/api/v1/intelligence/decisions", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const snapshot = await activityDecisionReader.latestSnapshot();
    return {
      data: snapshot,
      generatedAt: new Date().toISOString(),
      source: "postgres:activity-decision-snapshot",
    };
  });

  app.get("/api/v1/intelligence/trends", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const snapshot = await trendSignalReader.latestSnapshot();
    return {
      data: snapshot,
      generatedAt: new Date().toISOString(),
      source: "postgres:trend-snapshot",
    };
  });

  app.get("/api/v1/intelligence/opportunities", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const snapshot = await opportunityRankingReader.latestSnapshot();
    return {
      data: snapshot,
      generatedAt: new Date().toISOString(),
      source: "postgres:opportunity-ranking-snapshot",
    };
  });

  app.get("/api/v1/intelligence/liquidity-opportunities", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return {
      data: await liquidityOpportunityReader.latestSnapshot(),
      generatedAt: new Date().toISOString(),
      source: "postgres:liquidity-opportunity-snapshot",
    };
  });
  app.get("/api/v1/paper/portfolio", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return {
      data: await paperPortfolioReader.latestSnapshot(),
      generatedAt: new Date().toISOString(),
      source: "postgres:paper-portfolio-snapshot",
    };
  });
  app.get("/api/v1/paper/portfolio-analytics", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const portfolio = await paperPortfolioReader.latestSnapshot();
    if (!portfolio) return { data: null, generatedAt: new Date().toISOString(), source: "postgres:paper-portfolio-snapshot" };
    const positions = Object.entries(portfolio.positions).filter(([, quantity]) => /^\d+$/.test(quantity) && quantity !== "0");
    const totalUnits = positions.reduce((sum, [, quantity]) => sum + Number(quantity), 0);
    const largest = positions.reduce((best, current) => !best || Number(current[1]) > Number(best[1]) ? current : best, null as [string, string] | null);
    return { data: { asOf: portfolio.asOf, cash: portfolio.cash, openPositions: positions.length, totalUnits: totalUnits.toString(), largestPosition: largest ? { market: largest[0], quantity: largest[1] } : null, tradeCount: portfolio.tradeHistory.length, appliedTrades: portfolio.tradeHistory.filter((trade) => trade.status === "APPLIED").length, rejectedTrades: portfolio.tradeHistory.filter((trade) => trade.status === "REJECTED").length, liveExecution: false }, generatedAt: new Date().toISOString(), source: "postgres:paper-portfolio-snapshot" };
  });
  app.get("/api/v1/paper/performance", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return {
      data: await paperPerformanceReader.latestSnapshot(),
      generatedAt: new Date().toISOString(),
      source: "postgres:paper-performance-snapshot",
    };
  });
  app.get("/api/v1/paper/strategy-report", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const performance = await paperPerformanceReader.latestSnapshot();
    if (!performance) return { data: null, generatedAt: new Date().toISOString(), source: "postgres:paper-performance-snapshot" };
    const start = Number(performance.startEquity);
    const change = Number(performance.netChange);
    return {
      data: {
        strategyId: (performance as { strategyId?: string }).strategyId ?? "unknown",
        strategyVersion: (performance as { strategyVersion?: number }).strategyVersion ?? 1,
        mode: "PAPER",
        gate: (performance as { gate?: "PASS" | "FAIL" }).gate ?? "FAIL",
        endEquity: performance.endEquity,
        netChange: performance.netChange,
        roiBps: Number.isFinite(start) && start > 0 ? Math.round((change / start) * 10_000) : 0,
        maxDrawdown: performance.maxDrawdown,
        profitableSteps: performance.profitableSteps,
        losingSteps: performance.losingSteps,
        winRateBps: performance.profitableSteps + performance.losingSteps > 0 ? Math.round((performance.profitableSteps / (performance.profitableSteps + performance.losingSteps)) * 10_000) : 0,
        liveExecution: false,
        asOf: performance.asOf,
      },
      generatedAt: new Date().toISOString(),
      source: "postgres:paper-performance-snapshot",
    };
  });
  app.get("/api/v1/paper/strategy-outcomes", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const snapshots = paperPerformanceReader.recentSnapshots ? await paperPerformanceReader.recentSnapshots(20) : [];
    return { data: snapshots, generatedAt: new Date().toISOString(), source: "postgres:paper-performance-snapshot" };
  });
  app.get("/api/v1/paper/portfolio-summary", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const snapshots = paperPerformanceReader.recentSnapshots ? await paperPerformanceReader.recentSnapshots(20) : [];
    const numeric = snapshots.filter((snapshot) => /^-?\d+$/.test(snapshot.netChange));
    const changes = numeric.map((snapshot) => Number(snapshot.netChange));
    const totalNetChange = changes.reduce((sum, value) => sum + value, 0);
    const averageNetChange = changes.length ? Math.round(totalNetChange / changes.length) : 0;
    const bestRun = numeric.reduce((best, current) => !best || Number(current.netChange) > Number(best.netChange) ? current : best, null as (typeof numeric)[number] | null);
    const worstRun = numeric.reduce((worst, current) => !worst || Number(current.netChange) < Number(worst.netChange) ? current : worst, null as (typeof numeric)[number] | null);
    const peakDrawdown = numeric.reduce((peak, current) => Math.max(peak, Number(current.maxDrawdown) || 0), 0);
    return { data: { runs: numeric.length, totalNetChange: totalNetChange.toString(), averageNetChange: averageNetChange.toString(), bestRun: bestRun?.netChange ?? null, worstRun: worstRun?.netChange ?? null, peakDrawdown: peakDrawdown.toString(), mode: "PAPER", liveExecution: false }, generatedAt: new Date().toISOString(), source: "postgres:paper-performance-snapshot" };
  });
  app.get("/api/v1/paper/strategy-breakdown", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    const snapshots = paperPerformanceReader.recentSnapshots ? await paperPerformanceReader.recentSnapshots(20) : [];
    const groups = new Map<string, { strategyId: string; runs: number; total: number; best: number; worst: number; wins: number; losses: number }>();
    for (const snapshot of snapshots) {
      const value = Number(snapshot.netChange);
      if (!Number.isFinite(value)) continue;
      const strategyId = snapshot.strategyId ?? "unknown";
      const current = groups.get(strategyId) ?? { strategyId, runs: 0, total: 0, best: value, worst: value, wins: 0, losses: 0 };
      current.runs += 1;
      current.total += value;
      current.best = Math.max(current.best, value);
      current.worst = Math.min(current.worst, value);
      if (value > 0) current.wins += 1; else if (value < 0) current.losses += 1;
      groups.set(strategyId, current);
    }
    const data = [...groups.values()].map((group) => ({ ...group, totalNetChange: group.total.toString(), winRateBps: group.wins + group.losses > 0 ? Math.round((group.wins / (group.wins + group.losses)) * 10_000) : 0 })).sort((a, b) => b.total - a.total);
    return { data, generatedAt: new Date().toISOString(), source: "postgres:paper-performance-snapshot" };
  });
  app.get("/api/v1/system/health", async (request, reply) => {
    const startedAt = Date.now();
    allowLocalDashboard(request.headers.origin, reply);
    request.log.info({ route: "/api/v1/system/health", requestId: request.id }, "system health start");
    try {
      const paperSoak = await systemHealthReader.latestSnapshot();
      request.log.info({ route: "/api/v1/system/health", requestId: request.id, ms: Date.now() - startedAt }, "system health done");
      return {
        data: {
          service: "api",
          status: "ok",
          mode: runtimeStatus.mode,
          feedsEnabled: runtimeStatus.feedsEnabled,
          executionEnabled: false,
          paperSoak,
        },
        generatedAt: new Date().toISOString(),
        source: "postgres:system-health-snapshot",
      };
    } catch (error) {
      request.log.error({ route: "/api/v1/system/health", requestId: request.id, error: error instanceof Error ? error.message : String(error), ms: Date.now() - startedAt }, "system health failed");
      reply.code(500);
      return { error: "SYSTEM_HEALTH_UNAVAILABLE" };
    }
  });
  app.get("/api/v1/execution/testnet/audit/latest", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return { data: await testnetExecutionAuditReader.latest(), generatedAt: new Date().toISOString(), source: "postgres:testnet-execution-audit" };
  });
  app.get("/api/v1/wallets", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return { data: await managedWalletReader.list(), generatedAt: new Date().toISOString(), source: "postgres:managed-wallets" };
  });
  app.post<{ Params: { walletId: string } }>("/api/v1/wallets/:walletId/revoke", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    if (!managedWalletReader.revoke) { reply.code(501); return { error: "WALLET_MUTATION_UNAVAILABLE" }; }
    const revoked = await managedWalletReader.revoke(request.params.walletId);
    if (!revoked) { reply.code(404); return { error: "WALLET_NOT_FOUND" }; }
    return { walletId: request.params.walletId, status: "REVOKED", privateKeyTouched: false };
  });
  app.get("/api/v1/intelligence/propagation", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return {
      data: await propagationReader.latestSnapshot(),
      generatedAt: new Date().toISOString(),
      source: "postgres:propagation-snapshot",
    };
  });
  app.get("/api/v1/intelligence/wallets", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return { data: await walletScoreReader.latestSnapshot(), generatedAt: new Date().toISOString(), source: "postgres:wallet-score-snapshot" };
  });
  app.get("/api/v1/intelligence/gems", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return { data: await gemReader.latestSnapshot(), generatedAt: new Date().toISOString(), source: "postgres:gem-snapshot" };
  });
  app.get("/api/v1/intelligence/rotations", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return { data: await walletRotationReader.latestSnapshot(), generatedAt: new Date().toISOString(), source: "postgres:wallet-rotation-snapshot" };
  });
  app.get("/api/v1/intelligence/research", async (request, reply) => {
    allowLocalDashboard(request.headers.origin, reply);
    return { data: await researchReader.latestSnapshot(), generatedAt: new Date().toISOString(), source: "postgres:research-snapshot" };
  });

  app.get("/api/v1/system/overview", async () => ({
    mode: runtimeStatus.mode,
    proofRunEnabled: runtimeStatus.proofRunEnabled,
    feedsEnabled: runtimeStatus.feedsEnabled,
    executionEnabled: false,
    liveExecutionEnabled: false,
    stage: "M8_PAPER_VALIDATION_COMPLETE",
    reportingService: "api",
  }));

  return app;
}

function allowLocalDashboard(
  origin: string | undefined,
  reply: { header(name: string, value: string): unknown },
) {
  if (origin === "http://localhost:3000" || origin === "http://localhost:3001") {
    reply.header("access-control-allow-origin", origin);
    reply.header("vary", "Origin");
  }
}
