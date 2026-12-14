import type { EventEnvelope } from "@lattice/contracts";
import { describe, expect, it } from "vitest";
import {
  aggregateLiquidityActivity,
  identifyLiquidityActivityOpportunities,
} from "../src/index.js";

const liquidity = (
  eventId: string,
  eventType: "LIQUIDITY_ADDED" | "LIQUIDITY_REMOVED",
  delta: string,
): EventEnvelope => ({
  eventId,
  chainId: "8453",
  ecosystem: "EVM",
  eventType,
  source: "fixture",
  receivedAt: "2026-09-10T16:00:00.000Z",
  payload: {
    schemaVersion: 1,
    protocolFamily: "UNISWAP_V3",
    poolAddress: "0x1111111111111111111111111111111111111111",
    owner: "0x2222222222222222222222222222222222222222",
    tickLower: -60,
    tickUpper: 60,
    liquidityDelta: delta,
  },
  version: 1,
});

describe("aggregateLiquidityActivity", () => {
  it("aggregates signed liquidity movement with evidence", () => {
    expect(
      aggregateLiquidityActivity([
        liquidity("add", "LIQUIDITY_ADDED", "100000000000000000000000000000000000000"),
        liquidity("remove", "LIQUIDITY_REMOVED", "1"),
      ]),
    ).toEqual([
      {
        activityKey: "evm:8453:pool:0x1111111111111111111111111111111111111111",
        poolAddress: "0x1111111111111111111111111111111111111111",
        addCount: 1,
        removeCount: 1,
        netLiquidityDelta: "99999999999999999999999999999999999999",
        evidenceEventIds: ["add", "remove"],
      },
    ]);
  });

  it("rejects malformed liquidity events", () => {
    expect(() =>
      aggregateLiquidityActivity([liquidity("bad", "LIQUIDITY_ADDED", "-not-an-integer")]),
    ).toThrow();
    expect(() =>
      aggregateLiquidityActivity([
        { ...liquidity("swap", "LIQUIDITY_ADDED", "1"), eventType: "SWAP" },
      ]),
    ).toThrow();
  });

  it("only marks positive net liquidity flow as a candidate", () => {
    const activities = aggregateLiquidityActivity([
      liquidity("add", "LIQUIDITY_ADDED", "10"),
      liquidity("add-2", "LIQUIDITY_ADDED", "2"),
      liquidity("remove", "LIQUIDITY_REMOVED", "1"),
    ]);
    expect(identifyLiquidityActivityOpportunities(activities)).toEqual([
      {
        activityKey: "evm:8453:pool:0x1111111111111111111111111111111111111111",
        status: "CANDIDATE",
        reason: "POSITIVE_NET_LIQUIDITY",
        evidenceEventIds: ["add", "add-2", "remove"],
      },
    ]);
  });
});
