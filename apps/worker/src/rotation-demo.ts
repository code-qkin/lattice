import { detectWalletRotations, type WalletRotationTrade } from "@lattice/domain";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresWalletRotationRepository } from "@lattice/database";

const trades: WalletRotationTrade[] = [
  { wallet: "0xwallet1", soldToken: "USDC", boughtToken: "TOKEN_A", observedAt: "2026-01-01T00:00:00.000Z", eventId: "demo-sell-a", transactionHash: "0xtx1", ecosystem: "EVM", chainId: "1", venue: "uniswap-v3" },
  { wallet: "0xwallet1", soldToken: "TOKEN_A", boughtToken: "TOKEN_B", observedAt: "2026-01-01T00:04:00.000Z", eventId: "demo-buy-b", transactionHash: "0xtx2", ecosystem: "EVM", chainId: "1", venue: "uniswap-v3" },
];

const asOf = trades.at(-1)?.observedAt ?? new Date().toISOString();
const snapshot = {
  schemaVersion: 1 as const,
  asOf,
  rotations: detectWalletRotations(trades, { windowSeconds: 300, asOf }),
};

const config = loadRootConfig();
const database = createDatabase(config.DATABASE_URL);
const repository = new PostgresWalletRotationRepository(database.db);
const inserted = await repository.saveSnapshot(snapshot);
console.log(JSON.stringify({ inserted, snapshot }, null, 2));
await database.close();
