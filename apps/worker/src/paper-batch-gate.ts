const batches = [
  { batchId: "m8-batch-001", netChange: "194", maxDrawdown: "6", profitableSteps: 1 },
  { batchId: "m8-batch-002", netChange: "47", maxDrawdown: "3", profitableSteps: 1 },
];
const failures = batches.flatMap((batch) => {
  const reasons: string[] = [];
  if (BigInt(batch.netChange) < 0n) reasons.push("NEGATIVE_NET_CHANGE");
  if (BigInt(batch.maxDrawdown) > 100n) reasons.push("DRAWDOWN_LIMIT");
  if (batch.profitableSteps < 1) reasons.push("NO_PROFITABLE_STEP");
  return reasons.map((reason) => ({ batchId: batch.batchId, reason }));
});
console.log(JSON.stringify({ gate: { status: failures.length === 0 ? "PASS" : "FAIL", failures }, batches }, null, 2));
