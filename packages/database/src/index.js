import { activityDecisionResultSchema, activityFeatureResultSchema, eventEnvelopeSchema, evmPoolRecordSchema, trendSignalResultSchema, opportunityRankingResultSchema, } from "@lattice/contracts";
import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { activityDecisionSnapshots, activityFeatureSnapshots, evmPools, normalizedEvents, trendSignalSnapshots, opportunityRankingSnapshots, liquidityOpportunitySnapshots, paperPortfolioSnapshots, paperPerformanceSnapshots, propagationSnapshots, walletScoreSnapshots, gemSnapshots, walletRotationSnapshots, researchSnapshots, testnetExecutionAudits, managedWallets, systemHealthSnapshots, } from "./schema.js";
export function createDatabase(databaseUrl) {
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
    db;
    constructor(db) {
        this.db = db;
    }
    async save(event) {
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
    db;
    constructor(db) {
        this.db = db;
    }
    async get(chainId, poolAddress) {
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
            .where(and(eq(evmPools.chainId, chainId), eq(evmPools.poolAddress, poolAddress.toLowerCase())))
            .limit(1);
        const row = rows[0];
        return row ? evmPoolRecordSchema.parse(row) : undefined;
    }
    async upsert(pool) {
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
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    async listRecentEvents(limit, ecosystem, scope = "REAL") {
        const result = await this.pool.query(`select event_id, chain_id, ecosystem, event_type, source, received_at,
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
        limit $1`, [limit, ecosystem ?? null, scope]);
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
    async listProviderActivity() {
        const result = await this.pool.query(`select source as provider_id, chain_id, ecosystem,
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
        order by max(received_at) desc`);
        return result.rows.map((row) => ({
            providerId: row.provider_id,
            chainId: row.chain_id,
            ecosystem: row.ecosystem,
            eventsSeen: Number.parseInt(row.events_seen, 10),
            averageLatencyMs: row.average_latency_ms === null
                ? null
                : Math.round(Number.parseFloat(row.average_latency_ms)),
            lastSeenAt: row.last_seen_at.toISOString(),
        }));
    }
}
export class PostgresActivityFeatureRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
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
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: activityFeatureSnapshots.result })
            .from(activityFeatureSnapshots)
            .orderBy(desc(activityFeatureSnapshots.asOf))
            .limit(1);
        return rows[0] ? activityFeatureResultSchema.parse(rows[0].result) : null;
    }
}
export class PostgresActivityDecisionRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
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
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: activityDecisionSnapshots.result })
            .from(activityDecisionSnapshots)
            .orderBy(desc(activityDecisionSnapshots.asOf))
            .limit(1);
        return rows[0] ? activityDecisionResultSchema.parse(rows[0].result) : null;
    }
}
export class PostgresTrendSignalRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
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
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: trendSignalSnapshots.result })
            .from(trendSignalSnapshots)
            .orderBy(desc(trendSignalSnapshots.asOf))
            .limit(1);
        return rows[0] ? trendSignalResultSchema.parse(rows[0].result) : null;
    }
}
export class PostgresOpportunityRankingRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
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
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: opportunityRankingSnapshots.result })
            .from(opportunityRankingSnapshots)
            .orderBy(desc(opportunityRankingSnapshots.asOf))
            .limit(1);
        return rows[0] ? opportunityRankingResultSchema.parse(rows[0].result) : null;
    }
}
export class PostgresLiquidityOpportunityRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db
            .insert(liquidityOpportunitySnapshots)
            .values({
            asOf: new Date(input.asOf),
            schemaVersion: input.schemaVersion,
            result: input,
        })
            .onConflictDoNothing()
            .returning({ asOf: liquidityOpportunitySnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: liquidityOpportunitySnapshots.result })
            .from(liquidityOpportunitySnapshots)
            .orderBy(desc(liquidityOpportunitySnapshots.asOf))
            .limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresPaperPortfolioRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db
            .insert(paperPortfolioSnapshots)
            .values({ asOf: new Date(input.asOf), result: input })
            .onConflictDoNothing()
            .returning({ asOf: paperPortfolioSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: paperPortfolioSnapshots.result })
            .from(paperPortfolioSnapshots)
            .orderBy(desc(paperPortfolioSnapshots.asOf))
            .limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresPaperPerformanceRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db
            .insert(paperPerformanceSnapshots)
            .values({ asOf: new Date(input.asOf), result: input })
            .onConflictDoNothing()
            .returning({ asOf: paperPerformanceSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: paperPerformanceSnapshots.result })
            .from(paperPerformanceSnapshots)
            .orderBy(desc(paperPerformanceSnapshots.asOf))
            .limit(1);
        return rows[0]?.result ?? null;
    }
    async recentSnapshots(limit = 20) {
        const rows = await this.db
            .select({ result: paperPerformanceSnapshots.result })
            .from(paperPerformanceSnapshots)
            .orderBy(desc(paperPerformanceSnapshots.asOf))
            .limit(Math.max(1, Math.min(20, limit)));
        return rows.map((row) => row.result);
    }
}
export class PostgresPropagationRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db
            .insert(propagationSnapshots)
            .values({ asOf: new Date(input.asOf), result: input })
            .onConflictDoNothing()
            .returning({ asOf: propagationSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db
            .select({ result: propagationSnapshots.result })
            .from(propagationSnapshots)
            .orderBy(desc(propagationSnapshots.asOf))
            .limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresWalletScoreRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db.insert(walletScoreSnapshots).values({ asOf: new Date(input.asOf), result: input }).onConflictDoNothing().returning({ asOf: walletScoreSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db.select({ result: walletScoreSnapshots.result }).from(walletScoreSnapshots).orderBy(desc(walletScoreSnapshots.asOf)).limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresGemRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db.insert(gemSnapshots).values({ asOf: new Date(input.asOf), result: input }).onConflictDoNothing().returning({ asOf: gemSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db.select({ result: gemSnapshots.result }).from(gemSnapshots).orderBy(desc(gemSnapshots.asOf)).limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresWalletRotationRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db.insert(walletRotationSnapshots).values({ asOf: new Date(input.asOf), result: input }).onConflictDoNothing().returning({ asOf: walletRotationSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db.select({ result: walletRotationSnapshots.result }).from(walletRotationSnapshots).orderBy(desc(walletRotationSnapshots.asOf)).limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresResearchRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db.insert(researchSnapshots).values({ asOf: new Date(input.asOf), result: input }).onConflictDoNothing().returning({ asOf: researchSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db.select({ result: researchSnapshots.result }).from(researchSnapshots).orderBy(desc(researchSnapshots.asOf)).limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresTestnetExecutionAuditRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async save(auditId, result) {
        const inserted = await this.db.insert(testnetExecutionAudits).values({ auditId, result }).onConflictDoNothing().returning({ auditId: testnetExecutionAudits.auditId });
        return inserted.length === 1;
    }
    async latest() {
        const rows = await this.db.select({ result: testnetExecutionAudits.result }).from(testnetExecutionAudits).orderBy(desc(testnetExecutionAudits.createdAt)).limit(1);
        return rows[0]?.result ?? null;
    }
    async update(auditId, result) {
        const updated = await this.db.update(testnetExecutionAudits).set({ result }).where(eq(testnetExecutionAudits.auditId, auditId)).returning({ auditId: testnetExecutionAudits.auditId });
        return updated.length === 1;
    }
}
export class PostgresManagedWalletRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async upsert(wallet) {
        await this.db.insert(managedWallets).values(wallet).onConflictDoUpdate({ target: managedWallets.walletId, set: { status: wallet.status, label: wallet.label, maxSpendPerTrade: wallet.maxSpendPerTrade, secretRef: wallet.secretRef } });
    }
    async list() {
        return this.db.select().from(managedWallets);
    }
    async revoke(walletId) {
        const updated = await this.db.update(managedWallets).set({ status: "REVOKED" }).where(eq(managedWallets.walletId, walletId)).returning({ walletId: managedWallets.walletId });
        return updated.length === 1;
    }
}
export class PostgresSystemHealthRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async saveSnapshot(input) {
        const inserted = await this.db.insert(systemHealthSnapshots).values({ asOf: new Date(input.asOf), result: input }).onConflictDoNothing().returning({ asOf: systemHealthSnapshots.asOf });
        return inserted.length === 1;
    }
    async latestSnapshot() {
        const rows = await this.db.select({ result: systemHealthSnapshots.result }).from(systemHealthSnapshots).orderBy(desc(systemHealthSnapshots.asOf)).limit(1);
        return rows[0]?.result ?? null;
    }
}
export class PostgresReplaySwapReader {
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    async listReplaySwaps(fromInclusive, toInclusive) {
        const result = await this.pool.query(`select event_id, chain_id, ecosystem, source, received_at, chain_timestamp,
              block_number_or_slot, tx_hash_or_signature, event_index,
              provider_latency_ms, payload, version
         from normalized_events
        where event_type = 'SWAP'
          and (source = 'fixture' or source like 'replay-%')
          and coalesce(chain_timestamp, received_at) >= $1
          and coalesce(chain_timestamp, received_at) <= $2
        order by coalesce(chain_timestamp, received_at), event_id`, [fromInclusive, toInclusive]);
        return result.rows.map((row) => eventEnvelopeSchema.parse({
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
        }));
    }
}
export class PostgresReplayLiquidityReader {
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    async listReplayLiquidityEvents(toInclusive) {
        const result = await this.pool.query(`select event_id, chain_id, ecosystem, event_type, source, received_at, chain_timestamp, payload, version
          from normalized_events
         where event_type in ('LIQUIDITY_ADDED', 'LIQUIDITY_REMOVED')
           and (source = 'fixture' or source like 'replay-%')
           and coalesce(chain_timestamp, received_at) <= $1
         order by coalesce(chain_timestamp, received_at), event_id`, [toInclusive]);
        return result.rows.map((row) => eventEnvelopeSchema.parse({
            eventId: row.event_id,
            chainId: row.chain_id,
            ecosystem: row.ecosystem,
            eventType: row.event_type,
            source: row.source,
            receivedAt: row.received_at.toISOString(),
            ...(row.chain_timestamp ? { chainTimestamp: row.chain_timestamp.toISOString() } : {}),
            payload: row.payload,
            version: row.version,
        }));
    }
}
//# sourceMappingURL=index.js.map