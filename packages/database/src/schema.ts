import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const normalizedEvents = pgTable(
  "normalized_events",
  {
    eventId: varchar("event_id", { length: 240 }).primaryKey(),
    chainId: varchar("chain_id", { length: 80 }).notNull(),
    ecosystem: varchar("ecosystem", { length: 16 }).notNull(),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    source: varchar("source", { length: 120 }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    chainTimestamp: timestamp("chain_timestamp", { withTimezone: true }),
    blockNumberOrSlot: varchar("block_number_or_slot", { length: 100 }),
    txHashOrSignature: text("tx_hash_or_signature"),
    eventIndex: integer("event_index"),
    providerLatencyMs: integer("provider_latency_ms"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    version: integer("version").notNull(),
    persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("normalized_events_chain_received_idx").on(table.chainId, table.receivedAt),
    index("normalized_events_type_received_idx").on(table.eventType, table.receivedAt),
  ],
);

export const evmPools = pgTable(
  "evm_pools",
  {
    chainId: varchar("chain_id", { length: 80 }).notNull(),
    poolAddress: varchar("pool_address", { length: 42 }).notNull(),
    schemaVersion: integer("schema_version").notNull(),
    protocolFamily: varchar("protocol_family", { length: 40 }).notNull(),
    factoryAddress: varchar("factory_address", { length: 42 }).notNull(),
    token0: varchar("token0", { length: 42 }).notNull(),
    token1: varchar("token1", { length: 42 }).notNull(),
    feeTier: integer("fee_tier").notNull(),
    tickSpacing: integer("tick_spacing").notNull(),
    createdEventId: varchar("created_event_id", { length: 240 }).notNull().unique(),
    createdBlockNumber: varchar("created_block_number", { length: 100 }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.chainId, table.poolAddress] }),
    index("evm_pools_tokens_idx").on(table.chainId, table.token0, table.token1),
  ],
);

export const activityFeatureSnapshots = pgTable(
  "activity_feature_snapshots",
  {
    asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
    schemaVersion: integer("schema_version").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("activity_feature_snapshots_persisted_idx").on(table.persistedAt)],
);

export const activityDecisionSnapshots = pgTable(
  "activity_decision_snapshots",
  {
    asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
    schemaVersion: integer("schema_version").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("activity_decision_snapshots_persisted_idx").on(table.persistedAt)],
);

export const trendSignalSnapshots = pgTable(
  "trend_signal_snapshots",
  {
    asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
    schemaVersion: integer("schema_version").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("trend_signal_snapshots_persisted_idx").on(table.persistedAt)],
);

export const opportunityRankingSnapshots = pgTable(
  "opportunity_ranking_snapshots",
  {
    asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
    schemaVersion: integer("schema_version").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("opportunity_ranking_snapshots_persisted_idx").on(table.persistedAt)],
);

export const liquidityOpportunitySnapshots = pgTable(
  "liquidity_opportunity_snapshots",
  {
    asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
    schemaVersion: integer("schema_version").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull(),
    persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("liquidity_opportunity_snapshots_persisted_idx").on(table.persistedAt)],
);

export const paperPortfolioSnapshots = pgTable("paper_portfolio_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const paperPerformanceSnapshots = pgTable("paper_performance_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const propagationSnapshots = pgTable("propagation_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const walletScoreSnapshots = pgTable("wallet_score_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const gemSnapshots = pgTable("gem_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const walletRotationSnapshots = pgTable("wallet_rotation_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const researchSnapshots = pgTable("research_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});

export const testnetExecutionAudits = pgTable("testnet_execution_audits", {
  auditId: text("audit_id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
});

export const managedWallets = pgTable("managed_wallets", {
  walletId: text("wallet_id").primaryKey(),
  chain: text("chain").notNull(),
  publicAddress: text("public_address").notNull(),
  label: text("label").notNull(),
  maxSpendPerTrade: text("max_spend_per_trade").notNull(),
  secretRef: text("secret_ref").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const systemHealthSnapshots = pgTable("system_health_snapshots", {
  asOf: timestamp("as_of", { withTimezone: true }).primaryKey(),
  result: jsonb("result").$type<Record<string, unknown>>().notNull(),
  persistedAt: timestamp("persisted_at", { withTimezone: true }).defaultNow().notNull(),
});
