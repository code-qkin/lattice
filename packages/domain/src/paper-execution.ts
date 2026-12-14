export interface PaperExecutionIntent {
  intentId: string;
  side: "BUY" | "SELL";
  quantity: string;
  referencePrice: string;
  maxSlippageBps: number;
}

export interface PaperMarketQuote {
  bid: string;
  ask: string;
  feeBps: number;
}

export interface PaperExecutionResult {
  intentId: string;
  status: "FILLED" | "REJECTED";
  fillPrice: string | null;
  quantity: string;
  fee: string | null;
  reason: "FILLED" | "INVALID_INTENT" | "SLIPPAGE_EXCEEDED";
}

export function simulatePaperExecution(
  intent: PaperExecutionIntent,
  quote: PaperMarketQuote,
): PaperExecutionResult {
  let quantity: bigint;
  let referencePrice: bigint;
  let marketPrice: bigint;
  try {
    quantity = parsePositiveDecimal(intent.quantity);
    referencePrice = parsePositiveDecimal(intent.referencePrice);
    marketPrice = parsePositiveDecimal(intent.side === "BUY" ? quote.ask : quote.bid);
  } catch {
    return rejected(intent, "INVALID_INTENT");
  }
  if (intent.maxSlippageBps < 0 || !Number.isInteger(intent.maxSlippageBps) || quote.feeBps < 0) {
    return rejected(intent, "INVALID_INTENT");
  }
  const slippageBps = (abs(marketPrice - referencePrice) * 10_000n) / referencePrice;
  if (slippageBps > BigInt(intent.maxSlippageBps)) return rejected(intent, "SLIPPAGE_EXCEEDED");
  const fee = (quantity * marketPrice * BigInt(quote.feeBps)) / 10_000n;
  return {
    intentId: intent.intentId,
    status: "FILLED",
    fillPrice: marketPrice.toString(),
    quantity: quantity.toString(),
    fee: fee.toString(),
    reason: "FILLED",
  };
}

function parsePositiveDecimal(value: string): bigint {
  if (!/^\d+$/.test(value) || value === "0")
    throw new Error("Paper values must be positive integer strings");
  return BigInt(value);
}
function abs(value: bigint): bigint {
  return value < 0n ? -value : value;
}
function rejected(
  intent: PaperExecutionIntent,
  reason: "INVALID_INTENT" | "SLIPPAGE_EXCEEDED",
): PaperExecutionResult {
  return {
    intentId: intent.intentId,
    status: "REJECTED",
    fillPrice: null,
    quantity: intent.quantity,
    fee: null,
    reason,
  };
}
