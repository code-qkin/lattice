export interface WalletPerformanceObservation {
  wallet: string;
  tradeCount: number;
  winningTrades: number;
  realizedPnl: string;
  medianHoldSeconds: number;
  evidenceEventIds: string[];
}

export interface WalletScore {
  wallet: string;
  score: number;
  winRateBps: number;
  realizedPnl: string;
  copyable: boolean;
  evidenceEventIds: string[];
}

export function scoreWallets(inputs: readonly WalletPerformanceObservation[]): WalletScore[] {
  return [...inputs].sort((a, b) => a.wallet.localeCompare(b.wallet)).map((input) => {
    if (!input.wallet || !Number.isInteger(input.tradeCount) || input.tradeCount <= 0)
      throw new Error("wallet and positive tradeCount are required");
    if (!Number.isInteger(input.winningTrades) || input.winningTrades < 0 || input.winningTrades > input.tradeCount)
      throw new Error("winningTrades must be within tradeCount");
    if (!/^[-]?\d+$/.test(input.realizedPnl) || !Number.isInteger(input.medianHoldSeconds) || input.medianHoldSeconds < 0)
      throw new Error("realizedPnl and medianHoldSeconds are invalid");
    const winRateBps = Math.floor((input.winningTrades * 10_000) / input.tradeCount);
    const winPoints = Math.floor(winRateBps / 250); // 0-40
    const pnlPoints = BigInt(input.realizedPnl) > 0n ? 30 : 0;
    const consistencyPoints = input.tradeCount >= 5 ? 20 : 10;
    const timingPoints = input.medianHoldSeconds > 0 && input.medianHoldSeconds <= 86_400 ? 10 : 0;
    return {
      wallet: input.wallet,
      score: Math.min(100, winPoints + pnlPoints + consistencyPoints + timingPoints),
      winRateBps,
      realizedPnl: input.realizedPnl,
      copyable: input.tradeCount >= 5 && winRateBps >= 6_000 && BigInt(input.realizedPnl) > 0n,
      evidenceEventIds: [...new Set(input.evidenceEventIds)].sort(),
    };
  });
}
