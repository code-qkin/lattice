import { loadRootConfig } from "@lattice/config";
import { NatsJetStreamEventBus } from "@lattice/event-bus";
import {
  EventRacer,
  MockEvmWsAdapter,
  MockSolanaYellowstoneAdapter,
} from "@lattice/provider-router";

const config = loadRootConfig();
const runId = Date.now().toString(36);
const racer = new EventRacer();

const evmFixture = {
  chainId: "8453",
  blockNumber: "35100002",
  transactionHash: `0x${runId}`,
  logIndex: 0,
  eventType: "POOL_CREATED" as const,
  chainTimestamp: new Date().toISOString(),
  payload: { pool: "0x0000000000000000000000000000000000000002", mock: true },
};

const solanaFixture = {
  chainId: "mainnet-beta",
  slot: "294188002",
  signature: `M1${runId}`,
  instructionIndex: 1,
  eventType: "TOKEN_MINTED" as const,
  chainTimestamp: new Date().toISOString(),
  payload: { mint: `MockMint${runId}`, mock: true },
};

const [evmRace, solanaRace] = await Promise.all([
  racer.firstValid([
    new MockEvmWsAdapter({
      descriptor: { id: "mock-evm-ws-a", ecosystem: "EVM", kind: "EVM_WS", region: "us-east" },
      delayMs: 45,
      fixture: evmFixture,
    }),
    new MockEvmWsAdapter({
      descriptor: { id: "mock-evm-ws-b", ecosystem: "EVM", kind: "EVM_WS", region: "eu-west" },
      delayMs: 12,
      fixture: evmFixture,
    }),
  ]),
  racer.firstValid([
    new MockSolanaYellowstoneAdapter({
      descriptor: {
        id: "mock-yellowstone-a",
        ecosystem: "SOLANA",
        kind: "SOLANA_YELLOWSTONE",
        region: "us-east",
      },
      delayMs: 30,
      fixture: solanaFixture,
    }),
    new MockSolanaYellowstoneAdapter({
      descriptor: {
        id: "mock-yellowstone-b",
        ecosystem: "SOLANA",
        kind: "SOLANA_YELLOWSTONE",
        region: "eu-west",
      },
      delayMs: 8,
      fixture: solanaFixture,
    }),
  ]),
]);

const bus = await NatsJetStreamEventBus.connect(
  config.NATS_URL,
  config.EVENT_STREAM,
  config.EVENT_SUBJECT,
  "lattice-m1-demo",
);
await bus.publish(evmRace.event);
await bus.publish(solanaRace.event);
await bus.close();

console.log(
  JSON.stringify(
    {
      mode: "MOCK_ONLY",
      published: [
        {
          ecosystem: evmRace.event.ecosystem,
          eventId: evmRace.event.eventId,
          winner: evmRace.winnerProviderId,
          latencyMs: evmRace.event.providerLatencyMs,
        },
        {
          ecosystem: solanaRace.event.ecosystem,
          eventId: solanaRace.event.eventId,
          winner: solanaRace.winnerProviderId,
          latencyMs: solanaRace.event.providerLatencyMs,
        },
      ],
    },
    null,
    2,
  ),
);
