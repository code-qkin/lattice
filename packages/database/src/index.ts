import {
  activityDecisionResultSchema,
  activityFeatureResultSchema,
  eventEnvelopeSchema,
  evmPoolRecordSchema,
  trendSignalResultSchema,
  opportunityRankingResultSchema,
  type ActivityFeatureResult,
  type EventEnvelope,
  type EvmPoolRecord,
} from "@lattice/contracts";
import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  activityDecisionSnapshots,
  activityFeatureSnapshots,
  evmPools,
  normalizedEvents,
  trendSignalSnapshots,
  opportunityRankingSnapshots,
  liquidityOpportunitySnapshots,
  paperPortfolioSnapshots,
  paperPerformanceSnapshots,
  propagationSnapshots,
  walletScoreSnapshots,
  gemSnapshots,
  walletRotationSnapshots,
  researchSnapshots,
  testnetExecutionAudits,
  managedWallets,
  systemHealthSnapshots,
} from "./schema.js";

export interface PaperPortfolioSnapshot {
  asOf: string;
  cash: string;
  positions: Record<string, string>;
  tradeHistory: Array<{ intentId: string; status: "APPLIED" | "REJECTED"; reason: string }>;
}
export interface PaperPerformanceSnapshot {
  asOf: string;
  startEquity: string;
  endEquity: string;
  netChange: string;
  maxDrawdown: string;
  profitableSteps: number;
  losingSteps: number;
  batchId?: string;
  candidates?: Array<{ intentId: string; status: "APPLIED" | "REJECTED"; reason: string }>;
  strategyId?: string;
  strategyVersion?: number;
  enabled?: boolean;
  signalCount?: number;
  gate?: "PASS" | "FAIL";
}
export interface SystemHealthSnapshot {
  schemaVersion: 1;
  asOf: string;
  status: "PASS" | "FAIL";
  cycles: number;
  operations: number;
  applied: number;
  rejected: number;
  recovered: number;
  liveSubmissionAttempted: false;
  chainSoak?: Array<{ chainId: string; cycles: number; operations: number; applied: number; rejected: number; maxDrawdown: string }>;
}
export interface PropagationSnapshot {
  schemaVersion: 1;
  asOf: string;
  signals: Array<{
    correlationKey: string;
    status: "PROPAGATING" | "SINGLE_ECOSYSTEM";
    ecosystems: string[];
    evidenceEventIds: string[];
  }>;
}
export interface WalletScoreSnapshot {
  schemaVersion: 1;
  asOf: string;
  wallets: Array<{
    wallet: string;
    score: number;
    winRateBps: number;
    realizedPnl: string;
    copyable: boolean;
    evidenceEventIds: string[];
  }>;
  cohorts?: Array<{ cohort: "HIGH_CONVICTION" | "WATCH" | "REJECTED"; wallets: string[]; count: number }>;
}
export interface GemSnapshot {
  schemaVersion: 1;
  asOf: string;
  tokenGems: unknown[];
  nftGems: unknown[];
}

export interface LiquidityOpportunitySnapshot {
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
}

export interface DashboardEventRecord {
  eventId: string;
  chainId: string;
  ecosystem: "EVM" | "SOLANA";
  eventType: string;
  source: string;
  receivedAt: string;
  chainTimestamp: string | null;
  blockNumberOrSlot: string | null;
  providerLatencyMs: number | null;
}

export interface ProviderActivityRecord {
  providerId: string;
  chainId: string;
  ecosystem: "EVM" | "SOLANA";
  eventsSeen: number;
  averageLatencyMs: number | null;
  lastSeenAt: string;
}

export function createDatabase(databaseUrl: string) {
  const pool = new Pool({ connectionString: databaseUrl, max: 10 });
  const db = drizzle(pool);

  return {
    db,
    pool,
    async healthcheck() {
      await pool.query("select 1");
    },
    async close() {
      await pool.end();
    },
  };
}

export class PostgresEventRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async save(event: EventEnvelope): Promise<boolean> {
    const inserted = await this.db
      .insert(normalizedEvents)
      .values({
        ...event,
        receivedAt: new Date(event.receivedAt),
        chainTimestamp: event.chainTimestamp ? new Date(event.chainTimestamp) : null,
        eventIndex: event.eventIndex ?? null,
        providerLatencyMs: event.providerLatencyMs ? Math.round(event.providerLatencyMs) : null,
        blockNumberOrSlot: event.blockNumberOrSlot ?? null,
        txHashOrSignature: event.txHashOrSignature ?? null,
      })
      .onConflictDoNothing()
      .returning({ eventId: normalizedEvents.eventId });

    return inserted.length === 1;
  }
}

export class PostgresEvmPoolRegistry {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async get(chainId: string, poolAddress: string): Promise<EvmPoolRecord | undefined> {
    const rows = await this.db
      .select({
        chainId: evmPools.chainId,
        poolAddress: evmPools.poolAddress,
        schemaVersion: evmPools.schemaVersion,
        protocolFamily: evmPools.protocolFamily,
        factoryAddress: evmPools.factoryAddress,
        token0: evmPools.token0,
        token1: evmPools.token1,
        feeTier: evmPools.feeTier,
        tickSpacing: evmPools.tickSpacing,
        createdEventId: evmPools.createdEventId,
        createdBlockNumber: evmPools.createdBlockNumber,
      })
      .from(evmPools)
      .where(
        and(eq(evmPools.chainId, chainId), eq(evmPools.poolAddress, poolAddress.toLowerCase())),
      )
      .limit(1);
    const row = rows[0];
    return row ? evmPoolRecordSchema.parse(row) : undefined;
  }

  async upsert(pool: EvmPoolRecord): Promise<void> {
    const record = evmPoolRecordSchema.parse(pool);
    await this.db
      .insert(evmPools)
      .values(record)
      .onConflictDoUpdate({
        target: [evmPools.chainId, evmPools.poolAddress],
        set: {
          schemaVersion: record.schemaVersion,
          protocolFamily: record.protocolFamily,
          factoryAddress: record.factoryAddress,
          token0: record.token0,
          token1: record.token1,
          feeTier: record.feeTier,
          tickSpacing: record.tickSpacing,
          createdEventId: record.createdEventId,
          createdBlockNumber: record.createdBlockNumber,
          updatedAt: new Date(),
        },
      });
  }
}

export class PostgresDashboardRepository {
  constructor(private readonly pool: Pool) {}

  async listRecentEvents(
    limit: number,
    ecosystem?: "EVM" | "SOLANA",
    scope: "REAL" | "REPLAY" = "REAL",
  ): Promise<DashboardEventRecord[]> {
    const result = await this.pool.query<{
      event_id: string;
      chain_id: string;
      ecosystem: "EVM" | "SOLANA";
      event_type: string;
      source: string;
      received_at: Date;
      chain_timestamp: Date | null;
      block_number_or_slot: string | null;
      provider_latency_ms: number | null;
    }>(
      `select event_id, chain_id, ecosystem, event_type, source, received_at,
              chain_timestamp, block_number_or_slot, provider_latency_ms
        from normalized_events
        where ($2::text is null or ecosystem = $2)
          and (
            ($3 = 'REPLAY' and (source like 'fixture%' or source like 'replay-%'))
            or
            ($3 = 'REAL'
              and source not like 'mock-%'
              and source not like 'local-%'
              and source not like 'integration-%'
              and source not like 'fixture%'
              and source not like 'replay-%')
          )
        order by received_at desc
        limit $1`,
      [limit, ecosystem ?? null, scope],
    );

    return result.rows.map((row) => ({
      eventId: row.event_id,
      chainId: row.chain_id,
      ecosystem: row.ecosystem,
      eventType: row.event_type,
      source: row.source,
      receivedAt: row.received_at.toISOString(),
      chainTimestamp: row.chain_timestamp?.toISOString() ?? null,
      blockNumberOrSlot: row.block_number_or_slot,
      providerLatencyMs: row.provider_latency_ms,
    }));
  }

  async listProviderActivity(): Promise<ProviderActivityRecord[]> {
    const result = await this.pool.query<{
      provider_id: string;
      chain_id: string;
      ecosystem: "EVM" | "SOLANA";
      events_seen: string;
      average_latency_ms: string | null;
      last_seen_at: Date;
    }>(
      `select source as provider_id, chain_id, ecosystem,
              count(*)::text as events_seen,
              avg(provider_latency_ms)::text as average_latency_ms,
              max(received_at) as last_seen_at
         from normalized_events
        where source not like 'mock-%'
          and source not like 'local-%'
          and source not like 'integration-%'
          and source not like 'fixture%'
          and source not like 'replay-%'
        group by source, chain_id, ecosystem
        order by max(received_at) desc`,
    );

    return result.rows.map((row) => ({
      providerId: row.provider_id,
      chainId: row.chain_id,
      ecosystem: row.ecosystem,
      eventsSeen: Number.parseInt(row.events_seen, 10),
      averageLatencyMs:
        row.average_latency_ms === null
          ? null
          : Math.round(Number.parseFloat(row.average_latency_ms)),
      lastSeenAt: row.last_seen_at.toISOString(),
    }));
  }
}

export class PostgresActivityFeatureRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async saveSnapshot(input: ActivityFeatureResult): Promise<boolean> {
    const snapshot = activityFeatureResultSchema.parse(input);
    const inserted = await this.db
      .insert(activityFeatureSnapshots)
      .values({
        asOf: new Date(snapshot.asOf),
        schemaVersion: snapshot.schemaVersion,
        result: snapshot,
      })
      .onConflictDoNothing()
      .returning({ asOf: activityFeatureSnapshots.asOf });
    return inserted.length === 1;
  }

  async latestSnapshot(): Promise<ActivityFeatureResult | null> {
    const rows = await this.db
      .select({ result: activityFeatureSnapshots.result })
      .from(activityFeatureSnapshots)
      .orderBy(desc(activityFeatureSnapshots.asOf))
      .limit(1);
    return rows[0] ? activityFeatureResultSchema.parse(rows[0].result) : null;
  }
}

export class PostgresActivityDecisionRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async saveSnapshot(input: import("@lattice/contracts").ActivityDecisionResult): Promise<boolean> {
    const snapshot = activityDecisionResultSchema.parse(input);
    const inserted = await this.db
      .insert(activityDecisionSnapshots)
      .values({
        asOf: new Date(snapshot.sourceSnapshotAsOf),
        schemaVersion: snapshot.schemaVersion,
        result: snapshot,
      })
      .onConflictDoNothing()
      .returning({ asOf: activityDecisionSnapshots.asOf });
    return inserted.length === 1;
  }

  async latestSnapshot(): Promise<import("@lattice/contracts").ActivityDecisionResult | null> {
    const rows = await this.db
      .select({ result: activityDecisionSnapshots.result })
      .from(activityDecisionSnapshots)
      .orderBy(desc(activityDecisionSnapshots.asOf))
      .limit(1);
    return rows[0] ? activityDecisionResultSchema.parse(rows[0].result) : null;
  }
}

export class PostgresTrendSignalRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async saveSnapshot(input: import("@lattice/contracts").TrendSignalResult): Promise<boolean> {
    const snapshot = trendSignalResultSchema.parse(input);
    const inserted = await this.db
      .insert(trendSignalSnapshots)
      .values({
        asOf: new Date(snapshot.currentSnapshotAsOf),
        schemaVersion: snapshot.schemaVersion,
        result: snapshot,
      })
      .onConflictDoNothing()
      .returning({ asOf: trendSignalSnapshots.asOf });
    return inserted.length === 1;
  }

  async latestSnapshot(): Promise<import("@lattice/contracts").TrendSignalResult | null> {
    const rows = await this.db
      .select({ result: trendSignalSnapshots.result })
      .from(trendSignalSnapshots)
      .orderBy(desc(trendSignalSnapshots.asOf))
      .limit(1);
    return rows[0] ? trendSignalResultSchema.parse(rows[0].result) : null;
  }
}

export class PostgresOpportunityRankingRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async saveSnapshot(
    input: import("@lattice/contracts").OpportunityRankingResult,
  ): Promise<boolean> {
    const snapshot = opportunityRankingResultSchema.parse(input);
    const inserted = await this.db
      .insert(opportunityRankingSnapshots)
      .values({
        asOf: new Date(snapshot.rankedAt),
        schemaVersion: snapshot.schemaVersion,
        result: snapshot,
      })
      .onConflictDoNothing()
      .returning({ asOf: opportunityRankingSnapshots.asOf });
    return inserted.length === 1;
  }

  async latestSnapshot(): Promise<import("@lattice/contracts").OpportunityRankingResult | null> {
    const rows = await this.db
      .select({ result: opportunityRankingSnapshots.result })
      .from(opportunityRankingSnapshots)
      .orderBy(desc(opportunityRankingSnapshots.asOf))
      .limit(1);
    return rows[0] ? opportunityRankingResultSchema.parse(rows[0].result) : null;
  }
}

export class PostgresLiquidityOpportunityRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}

  async saveSnapshot(input: LiquidityOpportunitySnapshot): Promise<boolean> {
    const inserted = await this.db
      .insert(liquidityOpportunitySnapshots)
      .values({
        asOf: new Date(input.asOf),
        schemaVersion: input.schemaVersion,
        result: input as unknown as Record<string, unknown>,
      })
      .onConflictDoNothing()
      .returning({ asOf: liquidityOpportunitySnapshots.asOf });
    return inserted.length === 1;
  }

  async latestSnapshot(): Promise<LiquidityOpportunitySnapshot | null> {
    const rows = await this.db
      .select({ result: liquidityOpportunitySnapshots.result })
      .from(liquidityOpportunitySnapshots)
      .orderBy(desc(liquidityOpportunitySnapshots.asOf))
      .limit(1);
    return (rows[0]?.result as LiquidityOpportunitySnapshot | undefined) ?? null;
  }
}

export class PostgresPaperPortfolioRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: PaperPortfolioSnapshot): Promise<boolean> {
    const inserted = await this.db
      .insert(paperPortfolioSnapshots)
      .values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> })
      .onConflictDoNothing()
      .returning({ asOf: paperPortfolioSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<PaperPortfolioSnapshot | null> {
    const rows = await this.db
      .select({ result: paperPortfolioSnapshots.result })
      .from(paperPortfolioSnapshots)
      .orderBy(desc(paperPortfolioSnapshots.asOf))
      .limit(1);
    return (rows[0]?.result as PaperPortfolioSnapshot | undefined) ?? null;
  }
}

export class PostgresPaperPerformanceRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: PaperPerformanceSnapshot): Promise<boolean> {
    const inserted = await this.db
      .insert(paperPerformanceSnapshots)
      .values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> })
      .onConflictDoNothing()
      .returning({ asOf: paperPerformanceSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<PaperPerformanceSnapshot | null> {
    const rows = await this.db
      .select({ result: paperPerformanceSnapshots.result })
      .from(paperPerformanceSnapshots)
      .orderBy(desc(paperPerformanceSnapshots.asOf))
      .limit(1);
    return (rows[0]?.result as PaperPerformanceSnapshot | undefined) ?? null;
  }
  async recentSnapshots(limit = 20): Promise<PaperPerformanceSnapshot[]> {
    const rows = await this.db
      .select({ result: paperPerformanceSnapshots.result })
      .from(paperPerformanceSnapshots)
      .orderBy(desc(paperPerformanceSnapshots.asOf))
      .limit(Math.max(1, Math.min(20, limit)));
    return rows.map((row) => row.result as unknown as PaperPerformanceSnapshot);
  }
}

export class PostgresPropagationRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: PropagationSnapshot): Promise<boolean> {
    const inserted = await this.db
      .insert(propagationSnapshots)
      .values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> })
      .onConflictDoNothing()
      .returning({ asOf: propagationSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<PropagationSnapshot | null> {
    const rows = await this.db
      .select({ result: propagationSnapshots.result })
      .from(propagationSnapshots)
      .orderBy(desc(propagationSnapshots.asOf))
      .limit(1);
    return (rows[0]?.result as PropagationSnapshot | undefined) ?? null;
  }
}

export class PostgresWalletScoreRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: WalletScoreSnapshot): Promise<boolean> {
    const inserted = await this.db.insert(walletScoreSnapshots).values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> }).onConflictDoNothing().returning({ asOf: walletScoreSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<WalletScoreSnapshot | null> {
    const rows = await this.db.select({ result: walletScoreSnapshots.result }).from(walletScoreSnapshots).orderBy(desc(walletScoreSnapshots.asOf)).limit(1);
    return (rows[0]?.result as WalletScoreSnapshot | undefined) ?? null;
  }
}

export class PostgresGemRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: GemSnapshot): Promise<boolean> {
    const inserted = await this.db.insert(gemSnapshots).values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> }).onConflictDoNothing().returning({ asOf: gemSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<GemSnapshot | null> {
    const rows = await this.db.select({ result: gemSnapshots.result }).from(gemSnapshots).orderBy(desc(gemSnapshots.asOf)).limit(1);
    return (rows[0]?.result as GemSnapshot | undefined) ?? null;
  }
}

export class PostgresWalletRotationRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: import("@lattice/domain").WalletRotationSnapshot): Promise<boolean> {
    const inserted = await this.db.insert(walletRotationSnapshots).values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> }).onConflictDoNothing().returning({ asOf: walletRotationSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<import("@lattice/domain").WalletRotationSnapshot | null> {
    const rows = await this.db.select({ result: walletRotationSnapshots.result }).from(walletRotationSnapshots).orderBy(desc(walletRotationSnapshots.asOf)).limit(1);
    return (rows[0]?.result as import("@lattice/domain").WalletRotationSnapshot | undefined) ?? null;
  }
}

export class PostgresResearchRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: import("@lattice/domain").ResearchSnapshot): Promise<boolean> {
    const inserted = await this.db.insert(researchSnapshots).values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> }).onConflictDoNothing().returning({ asOf: researchSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<import("@lattice/domain").ResearchSnapshot | null> {
    const rows = await this.db.select({ result: researchSnapshots.result }).from(researchSnapshots).orderBy(desc(researchSnapshots.asOf)).limit(1);
    return (rows[0]?.result as import("@lattice/domain").ResearchSnapshot | undefined) ?? null;
  }
}

export class PostgresTestnetExecutionAuditRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async save(auditId: string, result: Record<string, unknown>): Promise<boolean> {
    const inserted = await this.db.insert(testnetExecutionAudits).values({ auditId, result }).onConflictDoNothing().returning({ auditId: testnetExecutionAudits.auditId });
    return inserted.length === 1;
  }
  async latest(): Promise<Record<string, unknown> | null> {
    const rows = await this.db.select({ result: testnetExecutionAudits.result }).from(testnetExecutionAudits).orderBy(desc(testnetExecutionAudits.createdAt)).limit(1);
    return rows[0]?.result ?? null;
  }
  async update(auditId: string, result: Record<string, unknown>): Promise<boolean> {
    const updated = await this.db.update(testnetExecutionAudits).set({ result }).where(eq(testnetExecutionAudits.auditId, auditId)).returning({ auditId: testnetExecutionAudits.auditId });
    return updated.length === 1;
  }
}

export class PostgresManagedWalletRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async upsert(wallet: import("@lattice/domain").ManagedWallet): Promise<void> {
    await this.db.insert(managedWallets).values(wallet).onConflictDoUpdate({ target: managedWallets.walletId, set: { status: wallet.status, label: wallet.label, maxSpendPerTrade: wallet.maxSpendPerTrade, secretRef: wallet.secretRef } });
  }
  async list(): Promise<import("@lattice/domain").ManagedWallet[]> {
    return this.db.select().from(managedWallets) as unknown as Promise<import("@lattice/domain").ManagedWallet[]>;
  }
  async revoke(walletId: string): Promise<boolean> {
    const updated = await this.db.update(managedWallets).set({ status: "REVOKED" }).where(eq(managedWallets.walletId, walletId)).returning({ walletId: managedWallets.walletId });
    return updated.length === 1;
  }
}

export class PostgresSystemHealthRepository {
  constructor(private readonly db: ReturnType<typeof createDatabase>["db"]) {}
  async saveSnapshot(input: SystemHealthSnapshot): Promise<boolean> {
    const inserted = await this.db.insert(systemHealthSnapshots).values({ asOf: new Date(input.asOf), result: input as unknown as Record<string, unknown> }).onConflictDoNothing().returning({ asOf: systemHealthSnapshots.asOf });
    return inserted.length === 1;
  }
  async latestSnapshot(): Promise<SystemHealthSnapshot | null> {
    const rows = await this.db.select({ result: systemHealthSnapshots.result }).from(systemHealthSnapshots).orderBy(desc(systemHealthSnapshots.asOf)).limit(1);
    return (rows[0]?.result as SystemHealthSnapshot | undefined) ?? null;
  }
}

export class PostgresReplaySwapReader {
  constructor(private readonly pool: Pool) {}

  async listReplaySwaps(fromInclusive: string, toInclusive: string): Promise<EventEnvelope[]> {
    const result = await this.pool.query<{
      event_id: string;
      chain_id: string;
      ecosystem: "EVM" | "SOLANA";
      source: string;
      received_at: Date;
      chain_timestamp: Date | null;
      block_number_or_slot: string | null;
      tx_hash_or_signature: string | null;
      event_index: number | null;
      provider_latency_ms: number | null;
      payload: Record<string, unknown>;
      version: number;
    }>(
      `select event_id, chain_id, ecosystem, source, received_at, chain_timestamp,
              block_number_or_slot, tx_hash_or_signature, event_index,
              provider_latency_ms, payload, version
         from normalized_events
        where event_type = 'SWAP'
          and (source = 'fixture' or source like 'replay-%')
          and coalesce(chain_timestamp, received_at) >= $1
          and coalesce(chain_timestamp, received_at) <= $2
        order by coalesce(chain_timestamp, received_at), event_id`,
      [fromInclusive, toInclusive],
    );

    return result.rows.map((row) =>
      eventEnvelopeSchema.parse({
        eventId: row.event_id,
        chainId: row.chain_id,
        ecosystem: row.ecosystem,
        eventType: "SWAP",
        source: row.source,
        receivedAt: row.received_at.toISOString(),
        ...(row.chain_timestamp ? { chainTimestamp: row.chain_timestamp.toISOString() } : {}),
        ...(row.block_number_or_slot ? { blockNumberOrSlot: row.block_number_or_slot } : {}),
        ...(row.tx_hash_or_signature ? { txHashOrSignature: row.tx_hash_or_signature } : {}),
        ...(row.event_index === null ? {} : { eventIndex: row.event_index }),
        ...(row.provider_latency_ms === null ? {} : { providerLatencyMs: row.provider_latency_ms }),
        payload: row.payload,
        version: row.version,
      }),
    );
  }
}

export class PostgresReplayLiquidityReader {
  constructor(private readonly pool: Pool) {}

  async listReplayLiquidityEvents(toInclusive: string): Promise<EventEnvelope[]> {
    const result = await this.pool.query<{
      event_id: string;
      chain_id: string;
      ecosystem: "EVM" | "SOLANA";
      event_type: "LIQUIDITY_ADDED" | "LIQUIDITY_REMOVED";
      source: string;
      received_at: Date;
      chain_timestamp: Date | null;
      payload: Record<string, unknown>;
      version: number;
    }>(
      `select event_id, chain_id, ecosystem, event_type, source, received_at, chain_timestamp, payload, version
          from normalized_events
         where event_type in ('LIQUIDITY_ADDED', 'LIQUIDITY_REMOVED')
           and (source = 'fixture' or source like 'replay-%')
           and coalesce(chain_timestamp, received_at) <= $1
         order by coalesce(chain_timestamp, received_at), event_id`,
      [toInclusive],
    );
    return result.rows.map((row) =>
      eventEnvelopeSchema.parse({
        eventId: row.event_id,
        chainId: row.chain_id,
        ecosystem: row.ecosystem,
        eventType: row.event_type,
        source: row.source,
        receivedAt: row.received_at.toISOString(),
        ...(row.chain_timestamp ? { chainTimestamp: row.chain_timestamp.toISOString() } : {}),
        payload: row.payload,
        version: row.version,
      }),
    );
  }
}
