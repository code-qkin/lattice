import type { AddressInfo } from "node:net";
import { loadConfig } from "@lattice/config";
import { EventRacer } from "@lattice/provider-router";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import { createBaseNewHeadsFeed } from "../src/base-feed.js";

const servers: WebSocketServer[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map((server) => {
      for (const client of server.clients) client.terminate();
      return new Promise<void>((resolve) => server.close(() => resolve()));
    }),
  );
});

describe("Base newHeads feed", () => {
  it("validates Base chain ID, subscribes read-only, and normalizes one block", async () => {
    const server = new WebSocketServer({ port: 0 });
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const requests: string[] = [];
    server.on("connection", (socket) => {
      socket.on("message", (data) => {
        const request = JSON.parse(data.toString()) as { id: number; method: string };
        requests.push(request.method);
        if (request.id === 1) socket.send(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x2105" }));
        if (request.id === 2) {
          socket.send(JSON.stringify({ jsonrpc: "2.0", id: 2, result: "base-heads" }));
          socket.send(
            JSON.stringify({
              jsonrpc: "2.0",
              method: "eth_subscription",
              params: {
                subscription: "base-heads",
                result: { hash: "0xB10C", number: "0x20", timestamp: "0x68c01d40" },
              },
            }),
          );
        }
      });
    });
    const address = server.address() as AddressInfo;
    const config = loadConfig({
      RUNTIME_MODE: "PROOF_RUN",
      PROOF_RUN_ENABLED: "true",
      PROOF_RUN_ALLOWED_PROVIDER_PROFILES: `EVM|base-test-ws|ws://127.0.0.1:${address.port}`,
      BASE_WS_ENABLED: "true",
      BASE_WS_PROVIDER_ID: "base-test-ws",
      BASE_WS_URL: `ws://127.0.0.1:${address.port}`,
      BASE_WS_STALE_AFTER_MS: "3000",
      BASE_WS_MAX_RECONNECTS: "0",
    });
    const { feed } = createBaseNewHeadsFeed(config);

    const result = await new EventRacer().firstValid([feed], 2_000);

    expect(requests).toEqual(["eth_chainId", "eth_subscribe"]);
    expect(requests).not.toContain("eth_sendRawTransaction");
    expect(result.event).toMatchObject({
      eventId: "evm:8453:block:0xb10c",
      blockNumberOrSlot: "32",
      eventType: "BLOCK",
    });
  });
});
