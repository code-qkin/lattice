import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import {
  EventRacer,
  ProviderHealthTracker,
  ResilientWebSocketFeed,
  normalizeEvmWebSocketMessage,
} from "../src/index.js";

const servers: WebSocketServer[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

describe("ResilientWebSocketFeed", () => {
  it("reconnects after a stale connection and updates provider health", async () => {
    const server = new WebSocketServer({ port: 0 });
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    let connections = 0;
    server.on("connection", (socket) => {
      connections += 1;
      if (connections === 2) {
        socket.send(JSON.stringify(evmMessage("0xReconnect")));
      }
    });
    const health = new ProviderHealthTracker();
    const descriptor = { id: "local-evm", ecosystem: "EVM" as const, kind: "EVM_WS" as const, region: "local" };
    const feed = new ResilientWebSocketFeed({
      descriptor,
      url: serverUrl(server),
      normalize: (message, receivedAt) =>
        normalizeEvmWebSocketMessage(message, descriptor.id, receivedAt),
      health,
      heartbeatIntervalMs: 10,
      staleAfterMs: 250,
      reconnectBaseMs: 10,
      reconnectMaxMs: 10,
      maxReconnectAttempts: 2,
    });

    const result = await new EventRacer().firstValid([feed], 5_000);

    expect(result.event.eventId).toBe("evm:8453:0xreconnect:0");
    expect(connections).toBe(2);
    expect(health.get("local-evm").failures).toBeGreaterThanOrEqual(1);
    expect(health.get("local-evm").wsConnected).toBe(true);
  });

  it("skips malformed frames without dropping the socket", async () => {
    const server = new WebSocketServer({ port: 0 });
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    server.on("connection", (socket) => {
      socket.send("not-json");
      socket.send(JSON.stringify(evmMessage("0xValid")));
    });
    const health = new ProviderHealthTracker();
    const descriptor = { id: "local-evm", ecosystem: "EVM" as const, kind: "EVM_WS" as const, region: "local" };
    const feed = new ResilientWebSocketFeed({
      descriptor,
      url: serverUrl(server),
      normalize: (message, receivedAt) =>
        normalizeEvmWebSocketMessage(message, descriptor.id, receivedAt),
      health,
      staleAfterMs: 1_000,
    });

    const result = await new EventRacer().firstValid([feed], 5_000);

    expect(result.event.eventId).toBe("evm:8453:0xvalid:0");
    expect(health.get("local-evm").failures).toBe(1);
  });
});

function serverUrl(server: WebSocketServer): string {
  const address = server.address() as AddressInfo;
  return `ws://127.0.0.1:${address.port}`;
}

function evmMessage(transactionHash: string) {
  return {
    chainId: "8453",
    blockNumber: "35100003",
    transactionHash,
    logIndex: 0,
    eventType: "POOL_CREATED",
    chainTimestamp: new Date().toISOString(),
    payload: { localTransport: true },
  };
}
