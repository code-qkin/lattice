export interface PaperEquityPoint {
  asOf: string;
  equity: string;
}

export interface PaperBatchGateInput {
  batchId: string;
  netChange: string;
  maxDrawdown: string;
  profitableSteps: number;
}

export function evaluatePaperBatchGate(
  batches: readonly PaperBatchGateInput[],
  limits: { maxDrawdown: string; minProfitableSteps: number } = { maxDrawdown: "100", minProfitableSteps: 1 },
) {
  const failures = batches.flatMap((batch) => {
    const reasons: string[] = [];
    if (BigInt(batch.netChange) < 0n) reasons.push("NEGATIVE_NET_CHANGE");
    if (BigInt(batch.maxDrawdown) > BigInt(limits.maxDrawdown)) reasons.push("DRAWDOWN_LIMIT");
    if (batch.profitableSteps < limits.minProfitableSteps) reasons.push("NO_PROFITABLE_STEP");
    return reasons.map((reason) => ({ batchId: batch.batchId, reason }));
  });
  return { status: failures.length === 0 ? "PASS" as const : "FAIL" as const, failures };
}

export function summarizePaperEquity(points: readonly PaperEquityPoint[]) {
  if (points.length === 0) throw new Error("At least one equity point is required");
  let peak = BigInt(points[0]!.equity);
  let maxDrawdown = 0n;
  let profitableSteps = 0;
  let losingSteps = 0;
  for (let i = 1; i < points.length; i += 1) {
    const equity = BigInt(points[i]!.equity);
    if (equity > peak) peak = equity;
    else if (peak - equity > maxDrawdown) maxDrawdown = peak - equity;
    const previous = BigInt(points[i - 1]!.equity);
    if (equity > previous) profitableSteps += 1;
    else if (equity < previous) losingSteps += 1;
  }
  const start = BigInt(points[0]!.equity);
  const end = BigInt(points.at(-1)!.equity);
  return {
    startEquity: start.toString(),
    endEquity: end.toString(),
    netChange: (end - start).toString(),
    maxDrawdown: maxDrawdown.toString(),
    profitableSteps,
    losingSteps,
  };
}
