import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresManagedWalletRepository } from "@lattice/database";
import { EncryptedFileVault, VaultWalletManager } from "@lattice/domain";
import { generateWalletMaterial } from "./wallet-generators.js";

const passphrase = process.env.LATTICE_VAULT_PASSPHRASE;
if (!passphrase) throw new Error("Set LATTICE_VAULT_PASSPHRASE first");
const path = process.env.LATTICE_VAULT_PATH ?? "./.data/lattice-vault.json";
mkdirSync(dirname(path), { recursive: true });
const vault = EncryptedFileVault.open(path, passphrase);
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresManagedWalletRepository(database.db);
const manager = new VaultWalletManager(vault, (wallet) => repository.upsert(wallet), async () => undefined);
const chain = process.argv[2] === "SOLANA" ? "SOLANA" : "EVM";
const wallet = await manager.create({ walletId: `${chain.toLowerCase()}-${Date.now()}`, chain, label: `${chain} managed wallet`, maxSpendPerTrade: "1" }, generateWalletMaterial);
console.log(JSON.stringify({ ok: true, wallet }, null, 2));
await database.close();
