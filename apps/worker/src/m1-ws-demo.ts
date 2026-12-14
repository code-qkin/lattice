import type { AddressInfo } from "node:net";
import { loadRootConfig } from "@lattice/config";
import { NatsJetStreamEventBus } from "@lattice/event-bus";
import {
  EventRacer,
  ProviderHealthTracker,
  ResilientWebSocketFeed,
  normalizeEvmWebSocketMessage,
  normalizeSolanaWebSocketMessage,
  type ProviderDescriptor,
} from "@lattice/provider-router";
import { WebSocket, WebSocketServer } from "ws";

const config = loadRootConfig();
const runId = Date.now().toString(36);
const server = new WebSocketServer({ port: 0 });
await new Promise<void>((resolve) => server.once("listening", () => resolve()));
const { port } = server.address() as AddressInfo;

const evmMessage = {
  chainId: "8453",
  blockNumber: "35100004",
  transactionHash: `0xws${runId}`,
  logIndex: 0,
  eventType: "POOL_CREATED",
  chainTimestamp: new Date().toISOString(),
  payload: { transport: "local-websocket", mock: true },
};
const solanaMessage = {
  chainId: "mainnet-beta",
  slot: "294188003",
  signature: `WS${runId}`,
  instructionIndex: 0,
  eventType: "TOKEN_MINTED",
  chainTimestamp: new Date().toISOString(),
  payload: { transport: "local-websocket", mock: true },
};

const routes: Record<string, { delayMs: number; payload: unknown }> = {
  "/evm-a": { delayMs: 45, payload: evmMessage },
  "/evm-b": { delayMs: 12, payload: evmMessage },
  "/solana-a": { delayMs: 35, payload: solanaMessage },
  "/solana-b": { delayMs: 8, payload: solanaMessage },
};

server.on("connection", (socket, request) => {
  const route = routes[request.url ?? ""];
  if (!route) {
    socket.close(1008, "unknown fixture route");
    return;
  }
  setTimeout(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(route.payload));
  }, route.delayMs);
});

const health = new ProviderHealthTracker();
const descriptor = (
  id: string,
  ecosystem: "EVM" | "SOLANA",
  kind: "EVM_WS" | "SOLANA_WS",
): ProviderDescriptor => ({ id, ecosystem, kind, region: "local" });
const evmFeed = (id: string, path: string) => {
  const provider = descriptor(id, "EVM", "EVM_WS");
  return new ResilientWebSocketFeed({
    descriptor: provider,
    url: `ws://127.0.0.1:${port}${path}`,
    normalize: (message, receivedAt) => normalizeEvmWebSocketMessage(message, id, receivedAt),
    health,
    heartbeatIntervalMs: 25,
    staleAfterMs: 250,
  });
};
const solanaFeed = (id: string, path: string) => {
  const provider = descriptor(id, "SOLANA", "SOLANA_WS");
  return new ResilientWebSocketFeed({
    descriptor: provider,
    url: `ws://127.0.0.1:${port}${path}`,
    normalize: (message, receivedAt) => normalizeSolanaWebSocketMessage(message, id, receivedAt),
    health,
    heartbeatIntervalMs: 25,
    staleAfterMs: 250,
  });
};

try {
  const racer = new EventRacer();
  const [evmRace, solanaRace] = await Promise.all([
    racer.firstValid([evmFeed("local-evm-ws-a", "/evm-a"), evmFeed("local-evm-ws-b", "/evm-b")]),
    racer.firstValid([
      solanaFeed("local-solana-ws-a", "/solana-a"),
      solanaFeed("local-solana-ws-b", "/solana-b"),
    ]),
  ]);
  const bus = await NatsJetStreamEventBus.connect(
    config.NATS_URL,
    config.EVENT_STREAM,
    config.EVENT_SUBJECT,
    "lattice-m1-ws-demo",
  );
  await bus.publish(evmRace.event);
  await bus.publish(solanaRace.event);
  await bus.close();

  console.log(
    JSON.stringify(
      {
        mode: "LOCAL_WEBSOCKET_FIXTURES",
        serverPort: port,
        published: [evmRace, solanaRace].map((race) => ({
          eventId: race.event.eventId,
          ecosystem: race.event.ecosystem,
          winner: race.winnerProviderId,
          providerHealth: health.get(race.winnerProviderId),
        })),
      },
      null,
      2,
    ),
  );
} finally {
  for (const client of server.clients) client.terminate();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
