import type { AppConfig } from "@lattice/config";
import { getEvmChainProfile } from "@lattice/domain";
import { createEvmNewHeadsFeed, ProviderHealthTracker, type ProviderEventFeed } from "@lattice/provider-router";

/** Builds the explicitly enabled, read-only EVM feeds for the worker racer. */
export function createConfiguredEvmFeeds(config: AppConfig, health = new ProviderHealthTracker()): ProviderEventFeed[] {
  const feeds: ProviderEventFeed[] = [];
  if (config.BASE_WS_ENABLED) {
    feeds.push(createEvmNewHeadsFeed({
      chainId: "8453",
      expectedHexChainId: "0x2105",
      providerId: config.BASE_WS_PROVIDER_ID,
      url: config.BASE_WS_URL,
      staleAfterMs: config.BASE_WS_STALE_AFTER_MS,
      maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS,
      health,
    }));
  }
  if (config.ARC_WS_ENABLED) {
    const profile = getEvmChainProfile("arc-testnet");
    feeds.push(createEvmNewHeadsFeed({
      chainId: String(profile.chainId),
      expectedHexChainId: `0x${profile.chainId.toString(16)}`,
      providerId: config.ARC_WS_PROVIDER_ID,
      url: config.ARC_WS_URL,
      staleAfterMs: config.BASE_WS_STALE_AFTER_MS,
      maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS,
      health,
    }));
    if (config.ARC_WS_SECONDARY_ENABLED) feeds.push(createEvmNewHeadsFeed({ chainId: String(profile.chainId), expectedHexChainId: `0x${profile.chainId.toString(16)}`, providerId: config.ARC_WS_SECONDARY_PROVIDER_ID, url: config.ARC_WS_SECONDARY_URL, staleAfterMs: config.BASE_WS_STALE_AFTER_MS, maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS, health }));
  }
  if (config.ROBINHOOD_WS_ENABLED) {
    const profile = getEvmChainProfile("robinhood-testnet");
    feeds.push(createEvmNewHeadsFeed({
      chainId: String(profile.chainId),
      expectedHexChainId: `0x${profile.chainId.toString(16)}`,
      providerId: config.ROBINHOOD_WS_PROVIDER_ID,
      url: config.ROBINHOOD_WS_URL,
      staleAfterMs: config.BASE_WS_STALE_AFTER_MS,
      maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS,
      health,
    }));
    if (config.ROBINHOOD_WS_SECONDARY_ENABLED && config.ROBINHOOD_WS_SECONDARY_URL) feeds.push(createEvmNewHeadsFeed({ chainId: String(profile.chainId), expectedHexChainId: `0x${profile.chainId.toString(16)}`, providerId: config.ROBINHOOD_WS_SECONDARY_PROVIDER_ID, url: config.ROBINHOOD_WS_SECONDARY_URL, staleAfterMs: config.BASE_WS_STALE_AFTER_MS, maxReconnectAttempts: config.BASE_WS_MAX_RECONNECTS, health }));
  }
  return feeds;
}
