import type { ManagedWallet, WalletChain } from "./wallet-manager.js";
import { registerManagedWallet, revokeManagedWallet } from "./wallet-manager.js";
import type { EncryptedFileVault } from "./encrypted-vault.js";

export interface GeneratedWalletMaterial { publicAddress: string; secret: string; }
export type WalletGenerator = (chain: WalletChain) => GeneratedWalletMaterial;

/** Coordinates wallet metadata and encrypted secrets. It deliberately has no export-to-file path. */
export class VaultWalletManager {
  constructor(private readonly vault: EncryptedFileVault, private readonly save: (wallet: ManagedWallet) => Promise<void>, private readonly remove: (walletId: string) => Promise<void>) {}

  async create(input: { walletId: string; chain: WalletChain; label: string; maxSpendPerTrade: string }, generate: WalletGenerator): Promise<ManagedWallet> {
    const material = generate(input.chain);
    const wallet = registerManagedWallet({ ...input, publicAddress: material.publicAddress, secretRef: `vault://wallet/${input.walletId}` });
    this.vault.put(wallet.secretRef, material.secret);
    await this.save(wallet);
    return wallet;
  }

  async revoke(wallet: ManagedWallet): Promise<ManagedWallet> {
    const revoked = revokeManagedWallet(wallet);
    this.vault.remove(wallet.secretRef);
    await this.remove(wallet.walletId);
    return revoked;
  }

  /** Recovery is intentionally explicit and returns the secret only to the caller in memory. */
  recover(secretRef: string): string {
    const secret = this.vault.get(secretRef);
    if (!secret) throw new Error("wallet secret not found or vault is locked");
    return secret;
  }
}
