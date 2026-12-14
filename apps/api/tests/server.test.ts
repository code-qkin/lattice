import { MemoryEventBus } from "@lattice/event-bus";
import { afterAll, describe, expect, it } from "vitest";
import { buildServer, type DashboardRepository } from "../src/server.js";

const bus = new MemoryEventBus();
const dashboardRepository: DashboardRepository = {
  async listRecentEvents() {
    return [
      {
        eventId: "evm:8453:block:0xabc",
        chainId: "8453",
        ecosystem: "EVM",
        eventType: "BLOCK",
        source: "base-test-ws",
        receivedAt: "2026-09-08T12:00:00.000Z",
        chainTimestamp: "2026-09-08T11:59:59.000Z",
        blockNumberOrSlot: "51039658",
        providerLatencyMs: 12,
      },
    ];
  },
  async listProviderActivity() {
    return [
      {
        providerId: "base-test-ws",
        chainId: "8453",
        ecosystem: "EVM",
        eventsSeen: 8,
        averageLatencyMs: 12,
        lastSeenAt: new Date().toISOString(),
      },
    ];
  },
};
const app = buildServer(
  bus,
  "silent",
  dashboardRepository,
  {
    async listProviderHealth() {
      return [
        {
          providerId: "base-test-ws",
          chainId: "8453",
          ecosystem: "EVM" as const,
          latencyEwmaMs: 8,
          successes: 20,
          failures: 1,
          consecutiveFailures: 0,
          headLag: 0,
          wsConnected: true,
          status: "healthy" as const,
          score: 96,
          observedAt: new Date().toISOString(),
        },
      ];
    },
  },
  {
    mode: "RESEARCH",
    proofRunEnabled: false,
    feedsEnabled: false,
    executionEnabled: false,
  },
  {
    async latestSnapshot() {
      return {
        schemaVersion: 1,
        asOf: "2026-09-10T12:00:00.000Z",
        features: [
          {
            activityKey: "evm:8453:pool:0x1111111111111111111111111111111111111111",
            ecosystem: "EVM",
            chainId: "8453",
            protocolFamily: "UNISWAP_V3",
            latestObservedAt: "2026-09-10T11:59:50.000Z",
            latestEventId: "evm:latest",
            recencySeconds: 10,
            windows: [
              {
                windowSeconds: 60,
                swapCount: 2,
                swapsPerMinute: 2,
                evidenceEventIds: ["evm:boundary", "evm:latest"],
              },
            ],
          },
          {
            activityKey: "solana:solana-mainnet:amm:So11111111111111111111111111111111111111112",
            ecosystem: "SOLANA",
            chainId: "solana-mainnet",
            protocolFamily: "JUPITER_V6",
            latestObservedAt: "2026-09-10T11:58:30.000Z",
            latestEventId: "sol:2",
            recencySeconds: 90,
            windows: [
              {
                windowSeconds: 60,
                swapCount: 0,
                swapsPerMinute: 0,
                evidenceEventIds: [],
              },
            ],
          },
        ],
      };
    },
  },
  {
    async latestSnapshot() {
      return {
        schemaVersion: 1,
        sourceSnapshotAsOf: "2026-09-10T13:00:00.000Z",
        policy: { windowSeconds: 60, minSwapCount: 2, maxRecencySeconds: 30 },
        decisions: [
          {
            activityKey: "evm:8453:pool:test",
            decision: "WATCH",
            reasonCodes: ["ACTIVITY_THRESHOLD_MET"],
            evaluatedMetrics: {
              windowSeconds: 60,
              swapCount: 3,
              swapsPerMinute: 3,
              recencySeconds: 5,
            },
            evidenceEventIds: ["active:1", "active:2", "active:3"],
          },
        ],
      };
    },
  },
  {
    async latestSnapshot() {
      return {
        schemaVersion: 1,
        previousSnapshotAsOf: "2026-09-10T13:00:00.000Z",
        currentSnapshotAsOf: "2026-09-10T13:01:00.000Z",
        windowSeconds: 60,
        minDeltaSwapCount: 1,
        signals: [
          {
            activityKey: "evm:8453:pool:test",
            direction: "RISING",
            windowSeconds: 60,
            previousSwapCount: 1,
            currentSwapCount: 3,
            deltaSwapCount: 2,
            currentRecencySeconds: 5,
            evidenceEventIds: ["old:1", "new:1"],
          },
        ],
      };
    },
  },
  {
    async latestSnapshot() {
      return {
        schemaVersion: 1,
        sourceSnapshotAsOf: "2026-09-10T15:00:00.000Z",
        rankedAt: "2026-09-10T15:00:01.000Z",
        opportunities: [
          {
            activityKey: "evm:8453:pool:test",
            opportunityType: "ACTIVITY",
            status: "CANDIDATE",
            score: 90,
            scoreComponents: { activityPoints: 30, trendPoints: 40, watchPoints: 20 },
            rejectionReason: null,
            evidenceEventIds: ["old:1", "new:1"],
          },
        ],
      };
    },
  },
  {
    async latestSnapshot() {
      return {
        schemaVersion: 1 as const,
        asOf: "2026-09-10T15:30:00.000Z",
        opportunities: [
          {
            activityKey: "evm:8453:pool:test",
            status: "CANDIDATE" as const,
            reason: "POSITIVE_NET_LIQUIDITY" as const,
            evidenceEventIds: ["liq:add"],
          },
        ],
      };
    },
  },
  {
    async latestSnapshot() {
      return {
        asOf: "2026-09-10T16:00:00.000Z",
        cash: "7994",
        positions: { "BASE/ETH": "2" },
        tradeHistory: [{ intentId: "x", status: "APPLIED" as const, reason: "FILLED" }],
      };
    },
  },
);

afterAll(async () => {
  await app.close();
});

describe("API", () => {
  it("reports the safe completed M8 operating mode", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/system/overview" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      mode: "RESEARCH",
      proofRunEnabled: false,
      feedsEnabled: false,
      executionEnabled: false,
      liveExecutionEnabled: false,
      stage: "M8_PAPER_VALIDATION_COMPLETE",
    });
  });

  it("reports safe mode and disabled execution in health", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ mode: "RESEARCH", executionEnabled: false });
  });

  it("serves system health with live execution locked", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/system/health",
      headers: { origin: "http://localhost:3000" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(response.json()).toMatchObject({
      source: "postgres:system-health-snapshot",
      data: {
        service: "api",
        status: "ok",
        mode: "RESEARCH",
        executionEnabled: false,
        paperSoak: null,
      },
    });
  });

  it("serves persisted dashboard events", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/dashboard/events?limit=10&ecosystem=EVM",
      headers: { origin: "http://localhost:3000" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(response.json()).toMatchObject({
      source: "postgres:real",
      data: [{ eventId: "evm:8453:block:0xabc", blockNumberOrSlot: "51039658" }],
    });
  });

  it("does not expose replay scope while operating in research mode", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/dashboard/events?scope=REPLAY",
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ error: "REPLAY_SCOPE_UNAVAILABLE" });
  });

  it("merges shared provider health with persisted race activity", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/dashboard/providers" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "redis+postgres",
      data: [
        {
          providerId: "base-test-ws",
          status: "healthy",
          raceStatus: "winning",
          eventsSeen: 8,
          wsConnected: true,
        },
      ],
    });
  });

  it("serves the latest persisted activity snapshot with ecosystem filtering", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/activity?ecosystem=SOLANA&limit=1",
      headers: { origin: "http://localhost:3000" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(response.json()).toMatchObject({
      source: "postgres:activity-snapshot",
      data: {
        schemaVersion: 1,
        asOf: "2026-09-10T12:00:00.000Z",
        features: [{ ecosystem: "SOLANA", latestEventId: "sol:2" }],
      },
    });
  });

  it("serves the latest persisted activity decisions", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/decisions",
      headers: { origin: "http://localhost:3000" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "postgres:activity-decision-snapshot",
      data: {
        schemaVersion: 1,
        decisions: [{ activityKey: "evm:8453:pool:test", decision: "WATCH" }],
      },
    });
  });

  it("serves the latest persisted trend snapshot", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/trends",
      headers: { origin: "http://localhost:3000" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "postgres:trend-snapshot",
      data: {
        schemaVersion: 1,
        signals: [{ activityKey: "evm:8453:pool:test", direction: "RISING" }],
      },
    });
  });

  it("serves the latest persisted opportunity ranking", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/opportunities",
      headers: { origin: "http://localhost:3000" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "postgres:opportunity-ranking-snapshot",
      data: {
        schemaVersion: 1,
        opportunities: [{ activityKey: "evm:8453:pool:test", status: "CANDIDATE" }],
      },
    });
  });

  it("serves the paper portfolio snapshot", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/paper/portfolio",
      headers: { origin: "http://localhost:3000" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "postgres:paper-portfolio-snapshot",
      data: { cash: "7994", positions: { "BASE/ETH": "2" }, tradeHistory: [{ status: "APPLIED" }] },
    });
  });

  it("serves the paper performance snapshot", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/paper/performance",
      headers: { origin: "http://localhost:3000" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "postgres:paper-performance-snapshot",
      data: null,
    });
  });

  it("serves the latest persisted liquidity opportunities", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/liquidity-opportunities",
      headers: { origin: "http://localhost:3000" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      source: "postgres:liquidity-opportunity-snapshot",
      data: {
        schemaVersion: 1,
        opportunities: [{ status: "CANDIDATE", reason: "POSITIVE_NET_LIQUIDITY" }],
      },
    });
  });

  it("rejects invalid activity query limits", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/activity?limit=0",
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: "INVALID_QUERY" });
  });

  it("rejects event ingestion outside REPLAY mode", async () => {
    const received: string[] = [];
    await bus.subscribe((event) => {
      received.push(event.eventId);
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      payload: {
        eventId: "evm:1:0x1:0",
        chainId: "1",
        ecosystem: "EVM",
        eventType: "SWAP",
        source: "fixture",
        receivedAt: new Date().toISOString(),
        payload: {},
        version: 1,
      },
    });
    expect(response.statusCode).toBe(403);
    expect(received).toEqual([]);
  });

  it("accepts loopback fixture ingestion only in REPLAY mode", async () => {
    const replayBus = new MemoryEventBus();
    const received: string[] = [];
    await replayBus.subscribe((event) => {
      received.push(event.eventId);
    });
    const replayApp = buildServer(replayBus, "silent", undefined, undefined, {
      mode: "REPLAY",
      proofRunEnabled: false,
      feedsEnabled: false,
      executionEnabled: false,
    });
    const response = await replayApp.inject({
      method: "POST",
      url: "/api/v1/events",
      payload: {
        eventId: "evm:1:0x2:0",
        chainId: "1",
        ecosystem: "EVM",
        eventType: "POOL_CREATED",
        source: "replay-fixture",
        receivedAt: "2026-09-09T12:00:00.000Z",
        blockNumberOrSlot: "35100000",
        payload: {
          schemaVersion: 1,
          protocolFamily: "UNISWAP_V3",
          factoryAddress: "0x1111111111111111111111111111111111111111",
          poolAddress: "0x2222222222222222222222222222222222222222",
          token0: "0x3333333333333333333333333333333333333333",
          token1: "0x4444444444444444444444444444444444444444",
          feeTier: 3000,
          tickSpacing: 60,
        },
        version: 1,
      },
    });
    expect(response.statusCode).toBe(202);
    expect(received).toEqual(["evm:1:0x2:0"]);
    await replayApp.close();
  });

  it("rejects malformed normalized payloads in REPLAY mode", async () => {
    const replayApp = buildServer(new MemoryEventBus(), "silent", undefined, undefined, {
      mode: "REPLAY",
      proofRunEnabled: false,
      feedsEnabled: false,
      executionEnabled: false,
    });
    const response = await replayApp.inject({
      method: "POST",
      url: "/api/v1/events",
      payload: {
        eventId: "evm:1:0x3:0",
        chainId: "1",
        ecosystem: "EVM",
        eventType: "SWAP",
        source: "fixture",
        receivedAt: "2026-09-09T12:00:00.000Z",
        payload: {},
        version: 1,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: "UNSUPPORTED_REPLAY_EVENT" });
    await replayApp.close();
  });

  it("returns 400 for an invalid event envelope", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      payload: { eventId: "missing-required-fields" },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: "INVALID_EVENT_ENVELOPE" });
  });
});
