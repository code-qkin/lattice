import { z } from "zod";

export const ecosystems = ["EVM", "SOLANA"] as const;

export const eventTypes = [
  "BLOCK",
  "TRANSACTION",
  "TRANSFER",
  "SWAP",
  "POOL_CREATED",
  "LIQUIDITY_ADDED",
  "LIQUIDITY_REMOVED",
  "TOKEN_DEPLOYED",
  "TOKEN_MINTED",
  "NFT_MINT",
  "NFT_SALE",
  "NFT_LISTING",
  "NFT_DELISTING",
  "SMART_WALLET_ACTION",
  "SOCIAL_SIGNAL",
  "TREND_SIGNAL",
  "GEM_SIGNAL",
  "OPPORTUNITY_CREATED",
  "RISK_ASSESSED",
  "EXECUTION_INTENT",
  "ORDER_SUBMITTED",
  "ORDER_CONFIRMED",
  "POSITION_OPENED",
  "POSITION_UPDATED",
  "POSITION_CLOSED",
] as const;

export const eventEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  chainId: z.string().min(1),
  ecosystem: z.enum(ecosystems),
  eventType: z.enum(eventTypes),
  source: z.string().min(1),
  receivedAt: z.iso.datetime(),
  chainTimestamp: z.iso.datetime().optional(),
  blockNumberOrSlot: z.string().min(1).optional(),
  txHashOrSignature: z.string().min(1).optional(),
  eventIndex: z.number().int().nonnegative().optional(),
  providerLatencyMs: z.number().nonnegative().optional(),
  payload: z.record(z.string(), z.unknown()),
  version: z.literal(1),
});

export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>;

const evmAddressSchema = z.string().regex(/^0x[0-9a-f]{40}$/);
const signedIntegerStringSchema = z.string().regex(/^-?(0|[1-9][0-9]*)$/);
const unsignedIntegerStringSchema = z.string().regex(/^(0|[1-9][0-9]*)$/);
const solanaPublicKeySchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
const u64StringSchema = z
  .string()
  .regex(/^(0|[1-9][0-9]*)$/)
  .refine((value) => BigInt(value) <= 18_446_744_073_709_551_615n, "Value exceeds u64");

export const normalizedEvmSwapPayloadSchema = z
  .object({
    schemaVersion: z.literal(1),
    protocolFamily: z.literal("UNISWAP_V3"),
    poolAddress: evmAddressSchema,
    sender: evmAddressSchema,
    recipient: evmAddressSchema,
    amount0Delta: signedIntegerStringSchema,
    amount1Delta: signedIntegerStringSchema,
    sqrtPriceX96: unsignedIntegerStringSchema,
    liquidity: unsignedIntegerStringSchema,
    tick: z.number().int().min(-8_388_608).max(8_388_607),
    token0: evmAddressSchema.optional(),
    token1: evmAddressSchema.optional(),
    feeTier: z.number().int().min(0).max(16_777_215).optional(),
  })
  .refine(
    ({ token0, token1, feeTier }) =>
      [token0, token1, feeTier].every((value) => value === undefined) ||
      [token0, token1, feeTier].every((value) => value !== undefined),
    { message: "Swap pool metadata must be complete or absent" },
  )
  .strict();

export type NormalizedEvmSwapPayload = z.infer<typeof normalizedEvmSwapPayloadSchema>;

export const normalizedEvmPoolCreatedPayloadSchema = z
  .object({
    schemaVersion: z.literal(1),
    protocolFamily: z.literal("UNISWAP_V3"),
    factoryAddress: evmAddressSchema,
    poolAddress: evmAddressSchema,
    token0: evmAddressSchema,
    token1: evmAddressSchema,
    feeTier: z.number().int().min(0).max(16_777_215),
    tickSpacing: z.number().int().min(-8_388_608).max(8_388_607),
  })
  .strict();

export type NormalizedEvmPoolCreatedPayload = z.infer<typeof normalizedEvmPoolCreatedPayloadSchema>;

export const normalizedEvmLiquidityPayloadSchema = z
  .object({
    schemaVersion: z.literal(1),
    protocolFamily: z.literal("UNISWAP_V3"),
    poolAddress: evmAddressSchema,
    owner: evmAddressSchema,
    tickLower: z.number().int().min(-8_388_608).max(8_388_607),
    tickUpper: z.number().int().min(-8_388_608).max(8_388_607),
    liquidityDelta: signedIntegerStringSchema,
  })
  .strict()
  .refine(({ tickLower, tickUpper }) => tickLower < tickUpper, "tickLower must be below tickUpper");

export type NormalizedEvmLiquidityPayload = z.infer<typeof normalizedEvmLiquidityPayloadSchema>;

export const JUPITER_V6_PROGRAM_ID = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";

export const normalizedSolanaJupiterV6SwapPayloadSchema = z
  .object({
    schemaVersion: z.literal(1),
    protocolFamily: z.literal("JUPITER_V6"),
    programId: z.literal(JUPITER_V6_PROGRAM_ID),
    instructionIndex: z.number().int().nonnegative(),
    amm: solanaPublicKeySchema,
    trader: solanaPublicKeySchema.optional(),
    inputMint: solanaPublicKeySchema,
    inputAmount: u64StringSchema,
    outputMint: solanaPublicKeySchema,
    outputAmount: u64StringSchema,
  })
  .strict();

export type NormalizedSolanaJupiterV6SwapPayload = z.infer<
  typeof normalizedSolanaJupiterV6SwapPayloadSchema
>;

export const activityWindowFeatureSchema = z
  .object({
    windowSeconds: z.number().int().positive(),
    swapCount: z.number().int().nonnegative(),
    swapsPerMinute: z.number().finite().nonnegative(),
    evidenceEventIds: z.array(z.string().min(1)),
  })
  .strict();

export const activityFeatureSchema = z
  .object({
    activityKey: z.string().min(1),
    ecosystem: z.enum(ecosystems),
    chainId: z.string().min(1),
    protocolFamily: z.enum(["UNISWAP_V3", "JUPITER_V6"]),
    latestObservedAt: z.iso.datetime(),
    latestEventId: z.string().min(1),
    recencySeconds: z.number().nonnegative(),
    windows: z.array(activityWindowFeatureSchema),
  })
  .strict();

export const activityFeatureResultSchema = z
  .object({
    schemaVersion: z.literal(1),
    asOf: z.iso.datetime(),
    features: z.array(activityFeatureSchema),
  })
  .strict();

export type ActivityWindowFeature = z.infer<typeof activityWindowFeatureSchema>;
export type ActivityFeature = z.infer<typeof activityFeatureSchema>;
export type ActivityFeatureResult = z.infer<typeof activityFeatureResultSchema>;

export const activityDecisionPolicySchema = z
  .object({
    windowSeconds: z.number().int().positive(),
    minSwapCount: z.number().int().nonnegative(),
    maxRecencySeconds: z.number().nonnegative(),
  })
  .strict();

export const activityDecisionSchema = z
  .object({
    activityKey: z.string().min(1),
    decision: z.enum(["WATCH", "IGNORE"]),
    reasonCodes: z.array(
      z.enum([
        "ACTIVITY_THRESHOLD_MET",
        "INSUFFICIENT_ACTIVITY",
        "STALE_ACTIVITY",
        "WINDOW_UNAVAILABLE",
      ]),
    ),
    evaluatedMetrics: z
      .object({
        windowSeconds: z.number().int().positive(),
        swapCount: z.number().int().nonnegative().nullable(),
        swapsPerMinute: z.number().finite().nonnegative().nullable(),
        recencySeconds: z.number().nonnegative(),
      })
      .strict(),
    evidenceEventIds: z.array(z.string().min(1)),
  })
  .strict();

export const activityDecisionResultSchema = z
  .object({
    schemaVersion: z.literal(1),
    sourceSnapshotAsOf: z.iso.datetime(),
    policy: activityDecisionPolicySchema,
    decisions: z.array(activityDecisionSchema),
  })
  .strict();

export type ActivityDecisionPolicy = z.infer<typeof activityDecisionPolicySchema>;
export type ActivityDecisionResult = z.infer<typeof activityDecisionResultSchema>;

export const trendSignalSchema = z
  .object({
    activityKey: z.string().min(1),
    direction: z.enum(["RISING", "FALLING", "STABLE", "INSUFFICIENT_HISTORY"]),
    windowSeconds: z.number().int().positive(),
    previousSwapCount: z.number().int().nonnegative().nullable(),
    currentSwapCount: z.number().int().nonnegative().nullable(),
    deltaSwapCount: z.number().int().nullable(),
    currentRecencySeconds: z.number().nonnegative().nullable(),
    evidenceEventIds: z.array(z.string().min(1)),
  })
  .strict();

export const trendSignalResultSchema = z
  .object({
    schemaVersion: z.literal(1),
    previousSnapshotAsOf: z.iso.datetime().nullable(),
    currentSnapshotAsOf: z.iso.datetime(),
    windowSeconds: z.number().int().positive(),
    minDeltaSwapCount: z.number().int().positive(),
    signals: z.array(trendSignalSchema),
  })
  .strict();

export type TrendSignalResult = z.infer<typeof trendSignalResultSchema>;

export const opportunityRankingSchema = z
  .object({
    activityKey: z.string().min(1),
    opportunityType: z.literal("ACTIVITY"),
    status: z.enum(["CANDIDATE", "REJECTED"]),
    score: z.number().int().min(0).max(100),
    scoreComponents: z
      .object({
        activityPoints: z.number().int().nonnegative(),
        trendPoints: z.number().int().nonnegative(),
        watchPoints: z.number().int().nonnegative(),
      })
      .strict(),
    rejectionReason: z.enum(["NOT_WATCHED", "NOT_RISING", "NO_ACTIVITY_FEATURE"]).nullable(),
    evidenceEventIds: z.array(z.string().min(1)),
  })
  .strict();

export const opportunityRankingResultSchema = z
  .object({
    schemaVersion: z.literal(1),
    sourceSnapshotAsOf: z.iso.datetime(),
    rankedAt: z.iso.datetime(),
    opportunities: z.array(opportunityRankingSchema),
  })
  .strict();

export type OpportunityRankingResult = z.infer<typeof opportunityRankingResultSchema>;

export const supportedReplayEventEnvelopeSchema = eventEnvelopeSchema.superRefine(
  (event, context) => {
    const payloadResult =
      event.ecosystem === "EVM" && event.eventType === "SWAP"
        ? normalizedEvmSwapPayloadSchema.safeParse(event.payload)
        : event.ecosystem === "EVM" && event.eventType === "POOL_CREATED"
          ? normalizedEvmPoolCreatedPayloadSchema.safeParse(event.payload)
          : event.ecosystem === "EVM" &&
              ["LIQUIDITY_ADDED", "LIQUIDITY_REMOVED"].includes(event.eventType)
            ? normalizedEvmLiquidityPayloadSchema.safeParse(event.payload)
            : event.ecosystem === "SOLANA" && event.eventType === "SWAP"
              ? normalizedSolanaJupiterV6SwapPayloadSchema.safeParse(event.payload)
              : undefined;

    if (!payloadResult) {
      context.addIssue({
        code: "custom",
        path: ["eventType"],
        message: `Replay does not support ${event.ecosystem} ${event.eventType} events`,
      });
      return;
    }

    if (!payloadResult.success) {
      context.addIssue({
        code: "custom",
        path: ["payload"],
        message: "Payload does not match the normalized replay event schema",
      });
    }
  },
);

export const evmPoolRecordSchema = normalizedEvmPoolCreatedPayloadSchema.extend({
  chainId: z.string().min(1),
  createdEventId: z.string().min(1),
  createdBlockNumber: unsignedIntegerStringSchema,
});

export type EvmPoolRecord = z.infer<typeof evmPoolRecordSchema>;

export const serviceHealthSchema = z.object({
  service: z.string(),
  status: z.enum(["ok", "degraded", "down"]),
  checkedAt: z.iso.datetime(),
  version: z.string(),
  mode: z.enum(["REPLAY", "RESEARCH", "PROOF_RUN"]),
  proofRunEnabled: z.boolean(),
  feedsEnabled: z.boolean(),
  executionEnabled: z.literal(false),
  dependencies: z.record(z.string(), z.enum(["ok", "unavailable", "not_configured"])),
});

export type ServiceHealth = z.infer<typeof serviceHealthSchema>;

export const ingestionResultSchema = z.object({
  eventId: z.string(),
  accepted: z.boolean(),
  duplicate: z.boolean(),
});

export type IngestionResult = z.infer<typeof ingestionResultSchema>;
