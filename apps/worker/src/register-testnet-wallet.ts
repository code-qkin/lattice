import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresManagedWalletRepository } from "@lattice/database";
import { registerManagedWallet } from "@lattice/domain";

const wallet = registerManagedWallet({
  walletId: "evm-base-sepolia-user-001",
  chain: "EVM",
  publicAddress: "0xaE4B6230E0864353a8d19aF12d0A215AAA8a6D0b",
  label: "Base Sepolia test wallet",
  maxSpendPerTrade: "10",
  secretRef: "vault://lattice/evm-base-sepolia-user-001",
});
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresManagedWalletRepository(database.db);
await repository.upsert(wallet);
console.log(JSON.stringify({ wallet, privateKeyStored: false }, null, 2));
await database.close();
