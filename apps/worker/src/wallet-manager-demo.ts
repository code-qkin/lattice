import { registerManagedWallet, revokeManagedWallet } from "@lattice/domain";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresManagedWalletRepository } from "@lattice/database";

const evm = registerManagedWallet({ walletId: "evm-test-001", chain: "EVM", publicAddress: "0x0000000000000000000000000000000000000001", label: "Base Sepolia test wallet", maxSpendPerTrade: "10", secretRef: "vault://lattice/evm-test-001" });
const solana = registerManagedWallet({ walletId: "sol-test-001", chain: "SOLANA", publicAddress: "11111111111111111111111111111111", label: "Solana devnet test wallet", maxSpendPerTrade: "10", secretRef: "vault://lattice/sol-test-001" });
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresManagedWalletRepository(database.db);
await repository.upsert(evm);
await repository.upsert(solana);
const revoked = revokeManagedWallet(evm);
await repository.upsert(revoked);
console.log(JSON.stringify({ added: [evm, solana], revoked, stored: await repository.list(), privateKeysReturned: false }, null, 2));
await database.close();
