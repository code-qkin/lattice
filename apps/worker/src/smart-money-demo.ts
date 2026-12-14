import { loadRootConfig } from "@lattice/config";
import { calculateWalletPnl, groupWalletCohorts, scoreWallets } from "@lattice/domain";
import { createDatabase, PostgresWalletScoreRepository } from "@lattice/database";

const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresWalletScoreRepository(database.db);
const asOf = new Date().toISOString();
const pnl = calculateWalletPnl([
  { wallet: "0xreplay-smart-wallet", market: "BASE/ETH", side: "BUY", quantity: "2", price: "100", evidenceEventId: "replay-wallet-1" },
  { wallet: "0xreplay-smart-wallet", market: "BASE/ETH", side: "SELL", quantity: "1", price: "160", evidenceEventId: "replay-wallet-2" },
  { wallet: "0xreplay-smart-wallet", market: "BASE/ETH", side: "SELL", quantity: "1", price: "160", evidenceEventId: "replay-wallet-3" },
  { wallet: "0xreplay-smart-wallet", market: "BASE/ETH", side: "BUY", quantity: "1", price: "120", evidenceEventId: "replay-wallet-4" },
  { wallet: "0xreplay-smart-wallet", market: "BASE/ETH", side: "SELL", quantity: "1", price: "140", evidenceEventId: "replay-wallet-5" },
  { wallet: "0xreplay-watch-wallet", market: "BASE/ETH", side: "BUY", quantity: "1", price: "200", evidenceEventId: "replay-watch-1" },
  { wallet: "0xreplay-watch-wallet", market: "BASE/ETH", side: "SELL", quantity: "1", price: "180", evidenceEventId: "replay-watch-2" },
]);
const wallets = scoreWallets(pnl.map((item) => ({ wallet: item.wallet, tradeCount: item.tradeCount, winningTrades: item.winningTrades, realizedPnl: item.realizedPnl, medianHoldSeconds: 600, evidenceEventIds: item.evidenceEventIds })));
const snapshot = { schemaVersion: 1 as const, asOf, wallets, cohorts: groupWalletCohorts(wallets) };
const inserted = await repository.saveSnapshot(snapshot);
console.log(JSON.stringify({ inserted, snapshot }, null, 2));
await database.close();
