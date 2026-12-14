import { ProviderHealthTracker } from "./health.js";
import { ResilientWebSocketFeed } from "./websocket-feed.js";
import {
  evmUniswapV3LiquidityRequests,
  normalizeUniswapV3LiquidityRpcMessage,
  type EvmLiquiditySubscriptionState,
} from "./evm-uniswap-v3-liquidity.js";

export interface UniswapV3LiquidityFeedOptions {
  chainId: string;
  expectedHexChainId: string;
  providerId: string;
  url: string;
  poolAddresses?: readonly string[];
  health?: ProviderHealthTracker;
  staleAfterMs?: number;
  maxReconnectAttempts?: number;
}

export function createUniswapV3LiquidityFeed(options: UniswapV3LiquidityFeedOptions) {
  const health = options.health ?? new ProviderHealthTracker();
  const state: EvmLiquiditySubscriptionState = { chainValidated: false };
  return {
    feed: new ResilientWebSocketFeed({
      descriptor: { id: options.providerId, ecosystem: "EVM", kind: "EVM_WS", region: "external" },
      url: options.url,
      initialMessages: [...evmUniswapV3LiquidityRequests(options.poolAddresses)],
      onConnected: () => {
        state.chainValidated = false;
        delete state.subscriptionId;
      },
      normalize: (message, receivedAt) =>
        normalizeUniswapV3LiquidityRpcMessage(message, {
          chainId: options.chainId,
          expectedHexChainId: options.expectedHexChainId,
          providerId: options.providerId,
          receivedAt,
          state,
        }),
      health,
      ...(options.staleAfterMs === undefined ? {} : { staleAfterMs: options.staleAfterMs }),
      ...(options.maxReconnectAttempts === undefined
        ? {}
        : { maxReconnectAttempts: options.maxReconnectAttempts }),
    }),
    health,
  };
}
