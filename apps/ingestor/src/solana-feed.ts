import type { AppConfig } from "@lattice/config";
import {
  ProviderHealthTracker,
  ResilientWebSocketFeed,
  normalizeSolanaSlotRpcMessage,
  solanaSlotSubscribeRequest,
  validateSolanaGenesis,
  type SolanaSlotSubscriptionState,
} from "@lattice/provider-router";

export interface SolanaSlotEndpoint {
  providerId: string;
  rpcUrl: string;
  websocketUrl: string;
}

export function createSolanaSlotFeed(
  config: AppConfig,
  health = new ProviderHealthTracker(),
  endpoint: SolanaSlotEndpoint = {
    providerId: config.SOLANA_WS_PROVIDER_ID,
    rpcUrl: config.SOLANA_RPC_URL,
    websocketUrl: config.SOLANA_WS_URL,
  },
) {
  const state: SolanaSlotSubscriptionState = {};
  return {
    feed: new ResilientWebSocketFeed({
      descriptor: {
        id: endpoint.providerId,
        ecosystem: "SOLANA",
        kind: "SOLANA_WS",
        region: "external",
      },
      url: endpoint.websocketUrl,
      beforeConnect: (signal) =>
        validateSolanaGenesis(
          endpoint.rpcUrl,
          config.SOLANA_EXPECTED_GENESIS_HASH,
          signal,
        ),
      initialMessages: [solanaSlotSubscribeRequest()],
      onConnected: () => {
        delete state.subscriptionId;
      },
      normalize: (message, receivedAt) =>
        normalizeSolanaSlotRpcMessage(message, {
          chainId: config.SOLANA_CHAIN_ID,
          providerId: endpoint.providerId,
          receivedAt,
          state,
        }),
      health,
      heartbeatIntervalMs: 5_000,
      staleAfterMs: config.SOLANA_WS_STALE_AFTER_MS,
      reconnectBaseMs: 500,
      reconnectMaxMs: 15_000,
      maxReconnectAttempts: config.SOLANA_WS_MAX_RECONNECTS,
    }),
    health,
  };
}
