import { describe, expect, it } from "vitest";
import {
  PaperTradingSession,
  buildPaperSignals,
  calculatePaperPerformance,
  runPaperStrategy,
  tokenCopyV1,
  nftCopyV1,
  nftMintV1,
  trendGemV1,
  lpYieldV1,
} from "../src/index.js";
describe("buildPaperSignals", () => {
  it("turns only quoted candidates into buy signals", () => {
    expect(
      buildPaperSignals(
        [
          { activityKey: "evm:p", status: "CANDIDATE" },
          { activityKey: "evm:q", status: "REJECTED" },
        ],
        { "evm:p": "BASE/ETH" },
        "2",
        { "BASE/ETH": "1000" },
        100,
      ),
    ).toEqual([
      {
        intentId: "paper:evm:p",
        market: "BASE/ETH",
        side: "BUY",
        quantity: "2",
        referencePrice: "1000",
        maxSlippageBps: 100,
      },
    ]);
  });

  it("runs a generated signal through paper execution and performance", () => {
    const signals = buildPaperSignals(
      [{ activityKey: "evm:p", status: "CANDIDATE" }],
      { "evm:p": "BASE/ETH" },
      "2",
      { "BASE/ETH": "1000" },
      100,
    );
    const session = new PaperTradingSession(
      { cash: "10000", positions: {} },
      { maxNotional: "3000", maxOpenPositions: 5 },
    );

    const results = runPaperStrategy(
      session,
      signals,
      { "BASE/ETH": { bid: "999", ask: "1000", feeBps: 30 } },
      { maxNotional: "3000", maxOpenPositions: 5 },
    );

    expect(results[0]?.status).toBe("APPLIED");
    expect(
      calculatePaperPerformance({
        initialCash: "10000",
        portfolio: session.snapshot(),
        marks: { "BASE/ETH": "1100" },
      }).netPnl,
    ).toBe("194");
  });
});

describe("tokenCopyV1", () => {
  it("copies only high-score wallet activity into bounded paper signals", () => {
    expect(tokenCopyV1.buildSignals(
      [
        { activityKey: "wallet:alpha", status: "CANDIDATE", score: 82 },
        { activityKey: "wallet:low", status: "CANDIDATE", score: 69 },
        { activityKey: "trend:other", status: "CANDIDATE", score: 95 },
      ],
      { "wallet:alpha": "BASE/ETH", "wallet:low": "BASE/ETH", "trend:other": "BASE/ETH" },
      { "BASE/ETH": "1000" },
    )).toEqual([{
      intentId: "paper:wallet:alpha",
      market: "BASE/ETH",
      side: "BUY",
      quantity: "1",
      referencePrice: "1000",
      maxSlippageBps: 75,
    }]);
  });
});

describe("nftCopyV1", () => {
  it("copies only high-score NFT wallet activity into paper signals", () => {
    expect(nftCopyV1.buildSignals(
      [
        { activityKey: "nft-wallet:alpha", status: "CANDIDATE", score: 88 },
        { activityKey: "nft-wallet:low", status: "CANDIDATE", score: 60 },
        { activityKey: "wallet:token", status: "CANDIDATE", score: 95 },
      ],
      { "nft-wallet:alpha": "NFT/CHROMA", "nft-wallet:low": "NFT/CHROMA", "wallet:token": "NFT/CHROMA" },
      { "NFT/CHROMA": "2" },
    )).toEqual([{
      intentId: "paper:nft-wallet:alpha",
      market: "NFT/CHROMA",
      side: "BUY",
      quantity: "1",
      referencePrice: "2",
      maxSlippageBps: 100,
    }]);
  });
});

describe("nftMintV1", () => {
  it("only mints high-score, explicitly tagged opportunities on paper", () => {
    expect(nftMintV1.buildSignals(
      [
        { activityKey: "nft-mint:alpha", status: "CANDIDATE", score: 79 },
        { activityKey: "nft-mint:low", status: "CANDIDATE", score: 74 },
        { activityKey: "nft-wallet:copy", status: "CANDIDATE", score: 99 },
      ],
      { "nft-mint:alpha": "MINT/CHROMA", "nft-mint:low": "MINT/CHROMA", "nft-wallet:copy": "MINT/CHROMA" },
      { "MINT/CHROMA": "0.05" },
    )).toMatchObject([{
      intentId: "paper:nft-mint:alpha",
      market: "MINT/CHROMA",
      side: "BUY",
      quantity: "1",
      referencePrice: "0.05",
      maxSlippageBps: 150,
    }]);
  });
});

describe("trendGemV1", () => {
  it("selects only high-score token and NFT gems for paper execution", () => {
    expect(trendGemV1.buildSignals(
      [
        { activityKey: "gem:token:nova", status: "CANDIDATE", score: 91 },
        { activityKey: "gem:nft:chroma", status: "CANDIDATE", score: 80 },
        { activityKey: "gem:low", status: "CANDIDATE", score: 79 },
      ],
      { "gem:token:nova": "BASE/NOVA", "gem:nft:chroma": "NFT/CHROMA", "gem:low": "BASE/LOW" },
      { "BASE/NOVA": "2", "NFT/CHROMA": "0.05", "BASE/LOW": "1" },
    )).toHaveLength(2);
  });
});

describe("lpYieldV1", () => {
  it("selects only qualifying LP yield opportunities", () => {
    expect(lpYieldV1.buildSignals(
      [
        { activityKey: "lp-yield:base-eth", status: "CANDIDATE", score: 82 },
        { activityKey: "lp-yield:low", status: "CANDIDATE", score: 74 },
        { activityKey: "gem:token:nova", status: "CANDIDATE", score: 99 },
      ],
      { "lp-yield:base-eth": "LP/BASE-ETH", "lp-yield:low": "LP/LOW", "gem:token:nova": "LP/NOVA" },
      { "LP/BASE-ETH": "1", "LP/LOW": "1", "LP/NOVA": "1" },
    )).toMatchObject([{
      intentId: "paper:lp-yield:base-eth",
      market: "LP/BASE-ETH",
      side: "BUY",
      quantity: "1",
      maxSlippageBps: 50,
    }]);
  });
});
