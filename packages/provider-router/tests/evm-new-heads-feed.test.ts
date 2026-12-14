import { describe, expect, it } from "vitest";
import { createEvmNewHeadsFeed } from "../src/index.js";

describe("createEvmNewHeadsFeed", () => {
  it("creates a chain-specific read-only provider feed", () => {
    const feed = createEvmNewHeadsFeed({
      chainId: "5042002",
      expectedHexChainId: "0x4cef52",
      providerId: "arc-testnet-ws",
      url: "wss://rpc.testnet.arc.network",
    });
    expect(feed.descriptor).toMatchObject({ id: "arc-testnet-ws", ecosystem: "EVM", kind: "EVM_WS" });
  });
});
