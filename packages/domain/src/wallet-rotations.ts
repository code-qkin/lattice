export interface WalletRotationTrade {
  wallet: string;
  soldToken: string;
  boughtToken: string;
  observedAt: string;
  eventId: string;
  transactionHash?: string;
  ecosystem: "EVM" | "SOLANA";
  chainId: string;
  venue: string;
}

export interface WalletRotation {
  rotationId: string;
  wallet: string;
  fromToken: string;
  toToken: string;
  sellEventId: string;
  buyEventId: string;
  sellTransactionHash?: string | undefined;
  buyTransactionHash?: string | undefined;
  sellAt: string;
  buyAt: string;
  gapSeconds: number;
  ecosystem: "EVM" | "SOLANA";
  chainId: string;
  venue: string;
}

export interface WalletRotationOptions {
  windowSeconds: number;
  asOf?: string;
}

export interface WalletRotationSnapshot {
  schemaVersion: 1;
  asOf: string;
  rotations: WalletRotation[];
}

const normalizeToken = (value: string): string => value.trim().toLowerCase();

export function detectWalletRotations(
  trades: readonly WalletRotationTrade[],
  options: WalletRotationOptions,
): WalletRotation[] {
  if (!Number.isSafeInteger(options.windowSeconds) || options.windowSeconds <= 0) {
    throw new Error("windowSeconds must be a positive safe integer");
  }
  const asOfMs = options.asOf ? Date.parse(options.asOf) : Number.POSITIVE_INFINITY;
  if (Number.isNaN(asOfMs)) throw new Error("asOf must be an ISO datetime");

  const ordered = trades
    .filter((trade) => Date.parse(trade.observedAt) <= asOfMs)
    .map((trade) => ({ ...trade, observedAtMs: Date.parse(trade.observedAt) }))
    .sort((left, right) => left.observedAtMs - right.observedAtMs || left.eventId.localeCompare(right.eventId));
  const rotations: WalletRotation[] = [];
  const byWallet = new Map<string, typeof ordered>();
  for (const trade of ordered) {
    const walletTrades = byWallet.get(trade.wallet) ?? [];
    for (const previous of walletTrades) {
      const gapSeconds = (trade.observedAtMs - previous.observedAtMs) / 1_000;
      if (gapSeconds < 0 || gapSeconds > options.windowSeconds) continue;
      if (normalizeToken(previous.boughtToken) !== normalizeToken(trade.soldToken)) continue;
      if (normalizeToken(previous.soldToken) === normalizeToken(trade.boughtToken)) continue;
      rotations.push({
        rotationId: `${trade.wallet}:${previous.eventId}:${trade.eventId}`,
        wallet: trade.wallet,
        fromToken: previous.soldToken,
        toToken: trade.boughtToken,
        sellEventId: previous.eventId,
        buyEventId: trade.eventId,
        sellTransactionHash: previous.transactionHash,
        buyTransactionHash: trade.transactionHash,
        sellAt: previous.observedAt,
        buyAt: trade.observedAt,
        gapSeconds,
        ecosystem: trade.ecosystem,
        chainId: trade.chainId,
        venue: trade.venue,
      });
    }
    walletTrades.push(trade);
    byWallet.set(trade.wallet, walletTrades);
  }
  return rotations.sort((left, right) => left.buyAt.localeCompare(right.buyAt) || left.rotationId.localeCompare(right.rotationId));
}
