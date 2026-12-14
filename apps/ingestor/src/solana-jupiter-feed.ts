import type { AppConfig } from "@lattice/config";
import {
  ProviderHealthTracker,
  ResilientWebSocketFeed,
  heliusJupiterV6TransactionSubscribeRequest,
  normalizeHeliusJupiterV6TransactionMessage,
  validateSolanaGenesis,
  type HeliusTransactionSubscriptionState,
} from "@lattice/provider-router";
import type { SolanaSlotEndpoint } from "./solana-feed.js";

export function createSolanaJupiterV6Feed(
  config: AppConfig,
  health = new ProviderHealthTracker(),
  endpoint: SolanaSlotEndpoint = {
    providerId: config.SOLANA_WS_PROVIDER_ID,
    rpcUrl: config.SOLANA_RPC_URL,
    websocketUrl: config.SOLANA_WS_URL,
  },
) {
  const state: HeliusTransactionSubscriptionState = {};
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
        validateSolanaGenesis(endpoint.rpcUrl, config.SOLANA_EXPECTED_GENESIS_HASH, signal),
      initialMessages: [heliusJupiterV6TransactionSubscribeRequest()],
      onConnected: () => {
        delete state.subscriptionId;
      },
      normalize: (message, receivedAt) =>
        normalizeHeliusJupiterV6TransactionMessage(message, {
          chainId: config.SOLANA_CHAIN_ID,
          providerId: endpoint.providerId,
          receivedAt,
          state,
        }),
      health,
      heartbeatIntervalMs: Math.min(30_000, Math.max(1_000, config.SOLANA_WS_STALE_AFTER_MS / 2)),
      staleAfterMs: config.SOLANA_WS_STALE_AFTER_MS,
      reconnectBaseMs: 500,
      reconnectMaxMs: 15_000,
      maxReconnectAttempts: config.SOLANA_WS_MAX_RECONNECTS,
    }),
    health,
  };
}
