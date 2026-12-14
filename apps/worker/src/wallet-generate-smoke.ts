import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { EncryptedFileVault, VaultWalletManager } from "@lattice/domain";
import { generateWalletMaterial } from "./wallet-generators.js";

const path = process.env.LATTICE_VAULT_PATH ?? "./.data/lattice-vault.json";
const passphrase = process.env.LATTICE_VAULT_PASSPHRASE;
if (!passphrase) throw new Error("Set LATTICE_VAULT_PASSPHRASE first");
mkdirSync(dirname(path), { recursive: true });
const vault = EncryptedFileVault.open(path, passphrase);
const manager = new VaultWalletManager(vault, async () => undefined, async () => undefined);
const evm = await manager.create({ walletId: `smoke-evm-${Date.now()}`, chain: "EVM", label: "Smoke EVM", maxSpendPerTrade: "1" }, generateWalletMaterial);
const sol = await manager.create({ walletId: `smoke-sol-${Date.now()}`, chain: "SOLANA", label: "Smoke Solana", maxSpendPerTrade: "1" }, generateWalletMaterial);
console.log(JSON.stringify({ ok: true, evmAddress: evm.publicAddress, solanaAddress: sol.publicAddress }));
vault.remove(evm.secretRef); vault.remove(sol.secretRef);
