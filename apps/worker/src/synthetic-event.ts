import type { EventEnvelope } from "@lattice/contracts";

export function createSyntheticPoolEvent(): EventEnvelope {
  return {
    eventId: "evm:8453:0xsynthetic:0",
    chainId: "8453",
    ecosystem: "EVM",
    eventType: "POOL_CREATED",
    source: "synthetic-rpc-a",
    receivedAt: new Date().toISOString(),
    chainTimestamp: new Date(Date.now() - 25).toISOString(),
    blockNumberOrSlot: "35100000",
    txHashOrSignature: "0xsynthetic",
    eventIndex: 0,
    providerLatencyMs: 25,
    payload: {
      pool: "0x0000000000000000000000000000000000000001",
      token0: "0x0000000000000000000000000000000000000002",
      token1: "0x0000000000000000000000000000000000000003",
    },
    version: 1,
  };
}
