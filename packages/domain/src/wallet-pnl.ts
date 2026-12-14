export interface WalletTrade {
  wallet: string;
  market: string;
  side: "BUY" | "SELL";
  quantity: string;
  price: string;
  evidenceEventId: string;
}

export interface WalletPnlResult {
  wallet: string;
  tradeCount: number;
  winningTrades: number;
  realizedPnl: string;
  openQuantity: string;
  evidenceEventIds: string[];
}

export function calculateWalletPnl(trades: readonly WalletTrade[]): WalletPnlResult[] {
  const wallets = new Map<string, { count: number; wins: number; pnl: bigint; open: Map<string, { quantity: bigint; cost: bigint }>; evidence: Set<string> }>();
  for (const trade of trades) {
    if (!/^\d+$/.test(trade.quantity) || !/^\d+$/.test(trade.price) || trade.quantity === "0" || trade.price === "0") throw new Error("trade quantity and price must be positive integers");
    const state = wallets.get(trade.wallet) ?? { count: 0, wins: 0, pnl: 0n, open: new Map(), evidence: new Set<string>() };
    const quantity = BigInt(trade.quantity); const price = BigInt(trade.price); const position = state.open.get(trade.market) ?? { quantity: 0n, cost: 0n };
    state.count += 1; state.evidence.add(trade.evidenceEventId);
    if (trade.side === "BUY") { position.quantity += quantity; position.cost += quantity * price; }
    else {
      if (position.quantity < quantity) throw new Error("sell exceeds open wallet position");
      const cost = (position.cost * quantity) / position.quantity; const pnl = quantity * price - cost;
      state.pnl += pnl; if (pnl > 0n) state.wins += 1; position.quantity -= quantity; position.cost -= cost;
    }
    state.open.set(trade.market, position); wallets.set(trade.wallet, state);
  }
  return [...wallets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([wallet, state]) => ({ wallet, tradeCount: state.count, winningTrades: state.wins, realizedPnl: state.pnl.toString(), openQuantity: [...state.open.values()].reduce((sum, position) => sum + position.quantity, 0n).toString(), evidenceEventIds: [...state.evidence].sort() }));
}
