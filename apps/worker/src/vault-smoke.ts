import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { EncryptedFileVault } from "@lattice/domain";

const path = process.env.LATTICE_VAULT_PATH ?? "./.data/lattice-vault.smoke.json";
const passphrase = process.env.LATTICE_VAULT_PASSPHRASE ?? "local smoke passphrase only";
mkdirSync(dirname(path), { recursive: true });
rmSync(path, { force: true });
const vault = EncryptedFileVault.create(path, passphrase);
vault.put("vault://smoke/test", "test-secret");
vault.lock();
const reopened = EncryptedFileVault.open(path, passphrase);
console.log(JSON.stringify({ ok: reopened.has("vault://smoke/test"), refs: reopened.listRefs() }));
rmSync(path, { force: true });
