import { privateKeyToAccount } from "viem/accounts";
import { EncryptedFileVault } from "@lattice/domain";

const passphrase = process.env.LATTICE_VAULT_PASSPHRASE;
if (!passphrase) throw new Error("Set LATTICE_VAULT_PASSPHRASE first");
const path = process.env.LATTICE_VAULT_PATH ?? "./.data/lattice-vault.json";
const secretRef = process.argv[2] ?? "vault://wallet/evm-1789341461017";
const expectedAddress = process.argv[3];
const vault = EncryptedFileVault.open(path, passphrase);
const secret = vault.get(secretRef);
if (!secret || !/^0x[0-9a-fA-F]{64}$/.test(secret)) throw new Error("Vault secret is missing or not an EVM private key");
const address = privateKeyToAccount(secret as `0x${string}`).address;
console.log(JSON.stringify({ signerReady: true, secretRef, address, matchesExpected: expectedAddress ? address.toLowerCase() === expectedAddress.toLowerCase() : null, signed: false, broadcasted: false }, null, 2));
vault.lock();
