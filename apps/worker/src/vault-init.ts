import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { EncryptedFileVault } from "@lattice/domain";

const path = process.env.LATTICE_VAULT_PATH ?? "./.data/lattice-vault.json";
const passphrase = process.env.LATTICE_VAULT_PASSPHRASE;
if (!passphrase) throw new Error("Set LATTICE_VAULT_PASSPHRASE in the local process environment first");
if (existsSync(path)) throw new Error("Vault already exists; refusing to overwrite it");
mkdirSync(dirname(path), { recursive: true });
EncryptedFileVault.create(path, passphrase);
console.log(JSON.stringify({ ok: true, path, initialized: true }));
