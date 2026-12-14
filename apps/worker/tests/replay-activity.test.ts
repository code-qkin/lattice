import type { ActivityFeatureResult, EventEnvelope, IngestionResult } from "@lattice/contracts";
import { describe, expect, it, vi } from "vitest";
import {
  runReplayActivityAfterProcessedSwap,
  runReplayDecisionAfterActivity,
  runReplayTrendAfterActivity,
  runReplayOpportunityAfterSignals,
  runReplayLiquidityAfterProcessedEvent,
  persistPaperSessionSnapshot,
  runAndPersistPaperTrade,
  runAndPersistPaperReplay,
  runReplayPropagationAfterProcessedEvent,
} from "../src/replay-activity.js";
import { PaperTradingSession } from "@lattice/domain";

const swap: EventEnvelope = {
  eventId: "evm:8453:0xfeed:0",
  chainId: "8453",
  ecosystem: "EVM",
  eventType: "SWAP",
  source: "fixture",
  receivedAt: "2026-09-10T12:00:01.000Z",
  chainTimestamp: "2026-09-10T12:00:00.000Z",
  payload: {},
  version: 1,
};

const accepted: IngestionResult = {
  eventId: swap.eventId,
  accepted: true,
  duplicate: false,
};

describe("runAndPersistPaperReplay", () => {
  it("persists the final replay equity summary", async () => {
    const policy = { maxNotional: "3000", maxOpenPositions: 5 };
    const session = new PaperTradingSession({ cash: "10000", positions: {} }, policy);
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const outcome = await runAndPersistPaperReplay(
      session,
      "10000",
      [{ asOf: "2026-09-11T10:00:00.000Z", signals: [], quotes: {}, marks: {} }],
      policy,
      { saveSnapshot },
    );

    expect(outcome.inserted).toBe(true);
    expect(saveSnapshot).toHaveBeenCalledWith({
      asOf: "2026-09-11T10:00:00.000Z",
      startEquity: "10000",
      endEquity: "10000",
      netChange: "0",
      maxDrawdown: "0",
      profitableSteps: 0,
      losingSteps: 0,
    });
  });
});

describe("runReplayPropagationAfterProcessedEvent", () => {
  it("persists cross-ecosystem propagation signals for replay swaps", async () => {
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const outcome = await runReplayPropagationAfterProcessedEvent(
      "REPLAY",
      swap,
      accepted,
      {
        listPropagationObservations: vi.fn().mockResolvedValue([
          { correlationKey: "asset:nova", ecosystem: "EVM", observedAt: swap.receivedAt, evidenceEventIds: ["e1"] },
          { correlationKey: "asset:nova", ecosystem: "SOLANA", observedAt: swap.receivedAt, evidenceEventIds: ["e2"] },
        ]),
      },
      { saveSnapshot },
    );

    expect(outcome?.snapshot.signals[0]).toMatchObject({
      correlationKey: "asset:nova",
      status: "PROPAGATING",
      ecosystems: ["EVM", "SOLANA"],
    });
    expect(saveSnapshot).toHaveBeenCalledOnce();
  });
});

describe("runReplayActivityAfterProcessedSwap", () => {
  const featureSnapshot: ActivityFeatureResult = {
    schemaVersion: 1,
    asOf: "2026-09-10T12:00:00.000Z",
    features: [],
  };

  it("runs the replay snapshot job with the chain timestamp", async () => {
    const run = vi.fn().mockResolvedValue({ inserted: true, snapshot: featureSnapshot });

    await expect(
      runReplayActivityAfterProcessedSwap("REPLAY", swap, accepted, { run }),
    ).resolves.toEqual({ inserted: true, snapshot: featureSnapshot });
    expect(run).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledWith({
      asOf: "2026-09-10T12:00:00.000Z",
      windowSeconds: [60, 300],
    });
  });

  it("allows duplicate redelivery retries but skips non-replay mode", async () => {
    const run = vi.fn().mockResolvedValue({ inserted: false, snapshot: featureSnapshot });
    const duplicate = { ...accepted, accepted: false, duplicate: true };

    await expect(
      runReplayActivityAfterProcessedSwap("REPLAY", swap, duplicate, { run }),
    ).resolves.toEqual({ inserted: false, snapshot: featureSnapshot });
    await expect(
      runReplayActivityAfterProcessedSwap("RESEARCH", swap, accepted, { run }),
    ).resolves.toBeNull();
    expect(run).toHaveBeenCalledOnce();
  });

  it("persists auditable decisions from the materialized snapshot", async () => {
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const outcome = await runReplayDecisionAfterActivity(
      "REPLAY",
      { snapshot: featureSnapshot },
      { saveSnapshot },
      { windowSeconds: 60, minSwapCount: 2, maxRecencySeconds: 30 },
    );

    expect(outcome?.inserted).toBe(true);
    expect(outcome?.result).toMatchObject({
      schemaVersion: 1,
      sourceSnapshotAsOf: featureSnapshot.asOf,
      decisions: [],
    });
    expect(saveSnapshot).toHaveBeenCalledOnce();
  });

  it("persists a trend signal from consecutive activity snapshots", async () => {
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const previous = { ...featureSnapshot, asOf: "2026-09-10T11:59:00.000Z" };
    const outcome = await runReplayTrendAfterActivity(
      "REPLAY",
      previous,
      { snapshot: featureSnapshot },
      { saveSnapshot },
    );

    expect(outcome?.inserted).toBe(true);
    expect(outcome?.result).toMatchObject({
      schemaVersion: 1,
      previousSnapshotAsOf: previous.asOf,
      currentSnapshotAsOf: featureSnapshot.asOf,
      signals: [],
    });
    expect(saveSnapshot).toHaveBeenCalledOnce();
  });

  it("persists an opportunity ranking only after all signals exist", async () => {
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const decision = {
      schemaVersion: 1 as const,
      sourceSnapshotAsOf: featureSnapshot.asOf,
      policy: { windowSeconds: 60, minSwapCount: 2, maxRecencySeconds: 30 },
      decisions: [],
    };
    const trend = {
      schemaVersion: 1 as const,
      previousSnapshotAsOf: null,
      currentSnapshotAsOf: featureSnapshot.asOf,
      windowSeconds: 60,
      minDeltaSwapCount: 1,
      signals: [],
    };

    const outcome = await runReplayOpportunityAfterSignals(
      "REPLAY",
      { snapshot: featureSnapshot },
      { result: decision },
      { result: trend },
      { saveSnapshot },
    );

    expect(outcome?.inserted).toBe(true);
    expect(outcome?.result.opportunities).toEqual([]);
    expect(saveSnapshot).toHaveBeenCalledOnce();
  });
});

describe("runReplayLiquidityAfterProcessedEvent", () => {
  it("materializes a replay liquidity snapshot from persisted events", async () => {
    const event: EventEnvelope = {
      eventId: "liq-add",
      chainId: "8453",
      ecosystem: "EVM",
      eventType: "LIQUIDITY_ADDED",
      source: "fixture",
      receivedAt: "2026-09-10T12:00:01.000Z",
      payload: {
        schemaVersion: 1,
        protocolFamily: "UNISWAP_V3",
        poolAddress: "0x1111111111111111111111111111111111111111",
        owner: "0x2222222222222222222222222222222222222222",
        tickLower: -60,
        tickUpper: 60,
        liquidityDelta: "10",
      },
      version: 1,
    };
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const outcome = await runReplayLiquidityAfterProcessedEvent(
      "REPLAY",
      event,
      { eventId: event.eventId, accepted: true, duplicate: false },
      { listReplayLiquidityEvents: vi.fn().mockResolvedValue([event]) },
      { saveSnapshot },
    );
    expect(outcome?.snapshot.opportunities[0]).toMatchObject({ status: "CANDIDATE" });
    expect(outcome?.snapshot.quality[0]).toMatchObject({
      status: "SUPPORTIVE",
      netLiquidityDelta: "10",
    });
    expect(saveSnapshot).toHaveBeenCalledOnce();
  });
});

describe("persistPaperSessionSnapshot", () => {
  it("persists an auditable paper session snapshot", async () => {
    const session = new PaperTradingSession(
      { cash: "1000", positions: {} },
      { maxNotional: "1000", maxOpenPositions: 1 },
    );
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    await expect(
      persistPaperSessionSnapshot(session, "2026-09-10T00:00:00.000Z", { saveSnapshot }),
    ).resolves.toBe(true);
    expect(saveSnapshot).toHaveBeenCalledWith({
      asOf: "2026-09-10T00:00:00.000Z",
      cash: "1000",
      positions: {},
      tradeHistory: [],
    });
  });
});

describe("runAndPersistPaperTrade", () => {
  it("persists the updated paper state after a simulated trade", async () => {
    const session = new PaperTradingSession(
      { cash: "1000", positions: {} },
      { maxNotional: "1000", maxOpenPositions: 1 },
    );
    const saveSnapshot = vi.fn().mockResolvedValue(true);
    const outcome = await runAndPersistPaperTrade(
      session,
      {
        intentId: "paper-1",
        market: "BASE/ETH",
        side: "BUY",
        quantity: "1",
        referencePrice: "100",
        maxSlippageBps: 100,
      },
      { bid: "99", ask: "100", feeBps: 30 },
      "2026-09-11T14:00:00.000Z",
      { maxNotional: "1000", maxOpenPositions: 1 },
      { saveSnapshot },
    );
    expect(outcome.result.status).toBe("APPLIED");
    expect(outcome.persisted).toBe(true);
    expect(saveSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({ cash: "900", positions: { "BASE/ETH": "1" } }),
    );
  });
});
