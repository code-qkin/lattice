import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { loadConfig } from "@lattice/config";
import { EventRacer, ProviderHealthTracker, validateSolanaGenesis } from "@lattice/provider-router";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import { createSolanaSlotFeed } from "../src/solana-feed.js";

const websocketServers: WebSocketServer[] = [];
const httpServers: Server[] = [];

afterEach(async () => {
  await Promise.all(
    websocketServers.splice(0).map((server) => {
      for (const client of server.clients) client.terminate();
      return new Promise<void>((resolve) => server.close(() => resolve()));
    }),
  );
  await Promise.all(
    httpServers.splice(0).map(
      (server) => new Promise<void>((resolve) => server.close(() => resolve())),
    ),
  );
});

describe("Solana slot feed", () => {
  it("validates genesis, subscribes read-only, and normalizes one slot", async () => {
    const genesisHash = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
    const rpcMethods: string[] = [];
    const httpServer = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk: Buffer) => {
        body += chunk.toString();
      });
      request.on("end", () => {
        const payload = JSON.parse(body) as { method: string };
        rpcMethods.push(payload.method);
        response.writeHead(200, { "connection": "close", "content-type": "application/json" });
        response.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: genesisHash }));
      });
    });
    httpServers.push(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));

    const websocketServer = new WebSocketServer({ port: 0 });
    websocketServers.push(websocketServer);
    await new Promise<void>((resolve) => websocketServer.once("listening", resolve));
    const websocketMethods: string[] = [];
    websocketServer.on("connection", (socket) => {
      socket.on("message", (data) => {
        const request = JSON.parse(data.toString()) as { id: number; method: string };
        websocketMethods.push(request.method);
        socket.send(JSON.stringify({ jsonrpc: "2.0", id: request.id, result: 12 }));
        socket.send(
          JSON.stringify({
            jsonrpc: "2.0",
            method: "slotNotification",
            params: { subscription: 12, result: { parent: 100, root: 90, slot: 101 } },
          }),
        );
      });
    });

    const httpAddress = httpServer.address() as AddressInfo;
    const websocketAddress = websocketServer.address() as AddressInfo;
    const rpcUrl = `http://127.0.0.1:${httpAddress.port}`;
    await validateSolanaGenesis(rpcUrl, genesisHash, AbortSignal.timeout(2_000));
    const config = loadConfig({
      RUNTIME_MODE: "PROOF_RUN",
      PROOF_RUN_ENABLED: "true",
      PROOF_RUN_ALLOWED_PROVIDER_PROFILES: `SOLANA|solana-public-mainnet-ws|ws://127.0.0.1:${websocketAddress.port}|http://127.0.0.1:${httpAddress.port}`,
      SOLANA_WS_ENABLED: "true",
      SOLANA_RPC_URL: rpcUrl,
      SOLANA_WS_URL: `ws://127.0.0.1:${websocketAddress.port}`,
      SOLANA_WS_STALE_AFTER_MS: "3000",
      SOLANA_WS_MAX_RECONNECTS: "0",
    });
    const { feed, health } = createSolanaSlotFeed(config);
    const result = await new EventRacer().firstValid([feed], 5_000).catch((error: unknown) => {
      throw new Error(
        `Solana test feed failed: ${JSON.stringify({ rpcMethods, websocketMethods, health: health.get(config.SOLANA_WS_PROVIDER_ID) })}`,
        { cause: error },
      );
    });

    expect(rpcMethods).toEqual(["getGenesisHash", "getGenesisHash"]);
    expect(websocketMethods).toEqual(["slotSubscribe"]);
    expect(websocketMethods).not.toContain("sendTransaction");
    expect(result.event).toMatchObject({
      eventId: "solana:mainnet-beta:slot:101",
      blockNumberOrSlot: "101",
      ecosystem: "SOLANA",
      eventType: "BLOCK",
    });
  }, 15_000);

  it("uses the secondary provider when the primary fails cluster validation", async () => {
    const genesisHash = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
    const primaryRpc = await startGenesisServer("wrong-cluster");
    const secondaryRpc = await startGenesisServer(genesisHash);
    const primaryWebsocket = new WebSocketServer({ port: 0 });
    const secondaryWebsocket = new WebSocketServer({ port: 0 });
    websocketServers.push(primaryWebsocket, secondaryWebsocket);
    await Promise.all([
      new Promise<void>((resolve) => primaryWebsocket.once("listening", resolve)),
      new Promise<void>((resolve) => secondaryWebsocket.once("listening", resolve)),
    ]);
    let primaryConnections = 0;
    primaryWebsocket.on("connection", () => {
      primaryConnections += 1;
    });
    secondaryWebsocket.on("connection", (socket) => {
      socket.on("message", (data) => {
        const request = JSON.parse(data.toString()) as { id: number };
        socket.send(JSON.stringify({ jsonrpc: "2.0", id: request.id, result: 44 }));
        socket.send(
          JSON.stringify({
            jsonrpc: "2.0",
            method: "slotNotification",
            params: { subscription: 44, result: { parent: 500, root: 490, slot: 501 } },
          }),
        );
      });
    });

    const primaryAddress = primaryWebsocket.address() as AddressInfo;
    const secondaryAddress = secondaryWebsocket.address() as AddressInfo;
    const config = loadConfig({
      RUNTIME_MODE: "PROOF_RUN",
      PROOF_RUN_ENABLED: "true",
      PROOF_RUN_ALLOWED_PROVIDER_PROFILES:
        "SOLANA|solana-public-mainnet-ws|wss://api.mainnet.solana.com|https://api.mainnet.solana.com",
      SOLANA_WS_ENABLED: "true",
      SOLANA_WS_STALE_AFTER_MS: "3000",
      SOLANA_WS_MAX_RECONNECTS: "0",
    });
    const health = new ProviderHealthTracker();
    const primary = createSolanaSlotFeed(config, health, {
      providerId: "primary-solana",
      rpcUrl: primaryRpc,
      websocketUrl: `ws://127.0.0.1:${primaryAddress.port}`,
    }).feed;
    const secondary = createSolanaSlotFeed(config, health, {
      providerId: "secondary-solana",
      rpcUrl: secondaryRpc,
      websocketUrl: `ws://127.0.0.1:${secondaryAddress.port}`,
    }).feed;

    const result = await new EventRacer().firstValid([primary, secondary], 5_000);

    expect(result.winnerProviderId).toBe("secondary-solana");
    expect(result.event.eventId).toBe("solana:mainnet-beta:slot:501");
    expect(primaryConnections).toBe(0);
    expect(health.get("primary-solana")).toMatchObject({ status: "down", wsConnected: false });
    expect(health.get("secondary-solana")).toMatchObject({ status: "healthy", wsConnected: true });
  }, 15_000);
});

async function startGenesisServer(genesisHash: string): Promise<string> {
  const server = createServer((request, response) => {
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "connection": "close", "content-type": "application/json" });
      response.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: genesisHash }));
    });
  });
  httpServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}
