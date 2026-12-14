import { ProviderHealthTracker } from "./health.js";
import { evmNewHeadsRequests, normalizeEvmNewHeadsRpcMessage, type EvmSubscriptionState } from "./evm-json-rpc.js";
import { ResilientWebSocketFeed } from "./websocket-feed.js";
import type { ProviderEventFeed } from "./types.js";

export interface EvmNewHeadsFeedConfig {
  chainId: string;
  expectedHexChainId: string;
  providerId: string;
  url: string;
  staleAfterMs?: number;
  maxReconnectAttempts?: number;
  health?: ProviderHealthTracker;
}

/** Creates a read-only, chain-validated newHeads feed for any EVM network. */
export function createEvmNewHeadsFeed(config: EvmNewHeadsFeedConfig): ProviderEventFeed {
  const state: EvmSubscriptionState = { chainValidated: false };
  return new ResilientWebSocketFeed({
    descriptor: { id: config.providerId, ecosystem: "EVM", kind: "EVM_WS", region: "global" },
    url: config.url,
    initialMessages: [...evmNewHeadsRequests()],
    normalize: (message, receivedAt) =>
      normalizeEvmNewHeadsRpcMessage(message, {
        chainId: config.chainId,
        expectedHexChainId: config.expectedHexChainId,
        providerId: config.providerId,
        receivedAt,
        state,
      }),
    ...(config.health ? { health: config.health } : {}),
    ...(config.staleAfterMs === undefined ? {} : { staleAfterMs: config.staleAfterMs }),
    ...(config.maxReconnectAttempts === undefined ? {} : { maxReconnectAttempts: config.maxReconnectAttempts }),
  });
}
