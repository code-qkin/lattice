import { createPublicClient, createWalletClient, http, type Chain } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { loadRootConfig } from "@lattice/config";
import { createDatabase, PostgresTestnetExecutionAuditRepository } from "@lattice/database";
import { EncryptedFileVault, getEvmChainProfile } from "@lattice/domain";

const passphrase = process.env.LATTICE_VAULT_PASSPHRASE;
if (!passphrase) throw new Error("Set LATTICE_VAULT_PASSPHRASE first");
const vault = EncryptedFileVault.open(process.env.LATTICE_VAULT_PATH ?? "./.data/lattice-vault.json", passphrase);
const secret = vault.get("vault://wallet/evm-1789341461017");
if (!secret || !/^0x[0-9a-fA-F]{64}$/.test(secret)) throw new Error("Generated EVM wallet secret unavailable");
const account = privateKeyToAccount(secret as `0x${string}`);
const to = "0x0000000000000000000000000000000000000002" as `0x${string}`;
const database = createDatabase(loadRootConfig().DATABASE_URL);
const repository = new PostgresTestnetExecutionAuditRepository(database.db);
const results = [];
for (const key of ["arc-testnet", "robinhood-testnet"] as const) {
  const profile = getEvmChainProfile(key);
  const chain: Chain = { id: profile.chainId, name: profile.name, nativeCurrency: { name: profile.nativeSymbol, symbol: profile.nativeSymbol, decimals: 18 }, rpcUrls: { default: { http: [profile.rpcUrl] } } };
  const transport = http(profile.rpcUrl);
  const publicClient = createPublicClient({ chain, transport });
  const walletClient = createWalletClient({ account, chain, transport });
  const balance = await publicClient.getBalance({ address: account.address });
  const gas = await publicClient.estimateGas({ account, to, value: 1n });
  const hash = await walletClient.sendTransaction({ account, to, value: 1n, gas });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const auditId = `audit-${key}-vault-wallet-1wei`;
  await repository.save(auditId, { auditId, route: key, ecosystem: "EVM", chainId: String(profile.chainId), from: account.address, to, value: "1", balanceWei: balance.toString(), estimatedGas: gas.toString(), transactionHash: hash, blockNumber: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(), status: receipt.status === "success" ? "CONFIRMED" : "FAILED", signed: true, broadcasted: true });
  results.push({ chain: profile.name, chainId: profile.chainId, transactionHash: hash, blockNumber: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(), status: receipt.status, signed: true, broadcasted: true });
}
console.log(JSON.stringify({ from: account.address, to, valueWei: "1", results }, null, 2));
vault.lock();
await database.close();
