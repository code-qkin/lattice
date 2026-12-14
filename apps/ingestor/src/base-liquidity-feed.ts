import type { AppConfig } from "@lattice/config";
import { createUniswapV3LiquidityFeed, ProviderHealthTracker } from "@lattice/provider-router";

export interface BaseLiquidityFeedEndpoint {
  providerId: string;
  url: string;
  poolAddresses: readonly string[];
}

export function createBaseLiquidityFeed(
  config: AppConfig,
  endpoint: BaseLiquidityFeedEndpoint,
  health = new ProviderHealthTracker(),
) {
  return createUniswapV3LiquidityFeed({
    chainId: "8453",
    expectedHexChainId: "0x2105",
    providerId: endpoint.providerId,
    url: endpoint.url,
    poolAddresses: endpoint.poolAddresses,
    health,
    staleAfterMs: config.BASE_WS_STALE_AFTER_MS,
    maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS,
  });
}
