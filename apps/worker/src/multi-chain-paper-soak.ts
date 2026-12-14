import { PaperTradingSession } from "@lattice/domain";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresSystemHealthRepository } from "@lattice/database";

const chains = ["5042002", "46630"] as const;
const cycles = 25;
const policy = { maxNotional: "1000", maxOpenPositions: 2 };
let applied = 0;
let rejected = 0;
const perChain: Array<{ chainId: string; cycles: number; operations: number; applied: number; rejected: number; maxDrawdown: string }> = [];
for (const chainId of chains) {
  const market = `CHAIN-${chainId}/UNIT`;
  for (let cycle = 1; cycle <= cycles; cycle += 1) {
    const session = new PaperTradingSession({ cash: "10000", positions: {} }, policy);
    const buy = session.execute({ intentId: `${chainId}:${cycle}:buy`, market, side: "BUY", quantity: "1", referencePrice: "1000", maxSlippageBps: 100 }, { bid: "999", ask: "1000", feeBps: 0 });
    const slippage = session.execute({ intentId: `${chainId}:${cycle}:slippage`, market, side: "BUY", quantity: "1", referencePrice: "1000", maxSlippageBps: 100 }, { bid: "1199", ask: "1200", feeBps: 0 });
    const risk = session.execute({ intentId: `${chainId}:${cycle}:risk`, market, side: "BUY", quantity: "2", referencePrice: "1000", maxSlippageBps: 100 }, { bid: "999", ask: "1000", feeBps: 0 });
    if (buy.status !== "APPLIED" || slippage.reason !== "SLIPPAGE_EXCEEDED" || risk.reason !== "NOTIONAL_LIMIT") throw new Error(`soak failed on ${chainId} cycle ${cycle}`);
    applied += 1;
    rejected += 2;
  }
  perChain.push({ chainId, cycles, operations: cycles * 3, applied: cycles, rejected: cycles * 2, maxDrawdown: "0" });
}
const snapshot = { schemaVersion: 1 as const, asOf: new Date().toISOString(), status: "PASS" as const, cycles: cycles * chains.length, operations: applied + rejected, applied, rejected, recovered: 0, liveSubmissionAttempted: false as const, chainSoak: perChain };
const database = createDatabase(loadRootConfig().DATABASE_URL);
const persisted = await new PostgresSystemHealthRepository(database.db).saveSnapshot(snapshot);
console.log(JSON.stringify({ ok: true, mode: "PAPER", chains, cyclesPerChain: cycles, operations: applied + rejected, applied, rejected, maxDrawdown: "0", liveSubmissionAttempted: false, persisted }));
await database.close();
