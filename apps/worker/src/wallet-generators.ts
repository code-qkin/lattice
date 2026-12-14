import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { Keypair } from "@solana/web3.js";
import type { WalletChain } from "@lattice/domain";
import type { GeneratedWalletMaterial, WalletGenerator } from "@lattice/domain";

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function encodeBase58(bytes: Uint8Array): string {
  let digits = [0];
  for (const byte of bytes) { let carry = byte; for (let i = 0; i < digits.length; i++) { const value = digits[i]! * 256 + carry; digits[i] = value % 58; carry = Math.floor(value / 58); } while (carry) { digits.push(carry % 58); carry = Math.floor(carry / 58); } }
  for (const byte of bytes) { if (byte !== 0) break; digits.push(0); }
  return digits.reverse().map((d) => BASE58[d]!).join("");
}

export const generateWalletMaterial: WalletGenerator = (chain: WalletChain): GeneratedWalletMaterial => {
  if (chain === "EVM") { const privateKey = generatePrivateKey(); return { publicAddress: privateKeyToAccount(privateKey).address, secret: privateKey }; }
  const keypair = Keypair.generate();
  return { publicAddress: keypair.publicKey.toBase58(), secret: encodeBase58(keypair.secretKey) };
};
