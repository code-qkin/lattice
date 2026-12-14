import type { AppConfig } from "@lattice/config";
import {
  ProviderHealthTracker,
  ResilientWebSocketFeed,
  evmNewHeadsRequests,
  normalizeEvmNewHeadsRpcMessage,
  type EvmSubscriptionState,
} from "@lattice/provider-router";

export interface BaseFeedEndpoint {
  providerId: string;
  url: string;
}

export function createBaseNewHeadsFeed(
  config: AppConfig,
  health = new ProviderHealthTracker(),
  endpoint: BaseFeedEndpoint = {
    providerId: config.BASE_WS_PROVIDER_ID,
    url: config.BASE_WS_URL,
  },
) {
  const state: EvmSubscriptionState = { chainValidated: false };
  return {
    feed: new ResilientWebSocketFeed({
      descriptor: {
        id: endpoint.providerId,
        ecosystem: "EVM",
        kind: "EVM_WS",
        region: "external",
      },
      url: endpoint.url,
      initialMessages: [...evmNewHeadsRequests()],
      onConnected: () => {
        state.chainValidated = false;
        delete state.subscriptionId;
      },
      normalize: (message, receivedAt) =>
        normalizeEvmNewHeadsRpcMessage(message, {
          chainId: "8453",
          expectedHexChainId: "0x2105",
          providerId: endpoint.providerId,
          receivedAt,
          state,
        }),
      health,
      heartbeatIntervalMs: 5_000,
      staleAfterMs: config.BASE_WS_STALE_AFTER_MS,
      reconnectBaseMs: 500,
      reconnectMaxMs: 15_000,
      maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS,
    }),
    health,
  };
}
