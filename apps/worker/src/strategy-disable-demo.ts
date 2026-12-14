import { createTrendFollowV1 } from "@lattice/domain";

const strategy = createTrendFollowV1(false);
const signals = strategy.buildSignals(
  [{ activityKey: "NOVA", status: "CANDIDATE", score: 99 }],
  { NOVA: "BASE/ETH" },
  { "BASE/ETH": "1000" },
);
console.log(JSON.stringify({ strategy: strategy.id, enabled: strategy.enabled, signals, gate: signals.length === 0 ? "PASS_DISABLED" : "FAIL" }, null, 2));
