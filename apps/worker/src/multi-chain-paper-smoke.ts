import { PaperTradingSession, runPaperReplay, trendFollowV1 } from "@lattice/domain";

const chains = [
  { chainId: "5042002", market: "ARC/USDC", score: 92 },
  { chainId: "46630", market: "ROBINHOOD/ETH", score: 88 },
] as const;
const results = chains.map((chain) => {
  const activityKey = `chain:${chain.chainId}:trend`;
  const signals = trendFollowV1.buildSignals(
    [{ activityKey, status: "CANDIDATE", score: chain.score }],
    { [activityKey]: chain.market },
    { [chain.market]: "1000" },
  );
  const session = new PaperTradingSession({ cash: "10000", positions: {} }, { maxNotional: "1000", maxOpenPositions: 2 });
  const replay = runPaperReplay(session, "10000", [{ asOf: new Date().toISOString(), signals, quotes: { [chain.market]: { bid: "999", ask: "1000", feeBps: 30 } }, marks: { [chain.market]: "1025" } }], { maxNotional: "1000", maxOpenPositions: 2 });
  return { chainId: chain.chainId, market: chain.market, signalCount: signals.length, netChange: replay.summary.netChange, gate: replay.summary.netChange.startsWith("-") ? "FAIL" : "PASS" };
});
console.log(JSON.stringify({ ok: results.every((result) => result.gate === "PASS"), mode: "PAPER", results }));
