import { getEvmChainProfile } from "@lattice/domain";
import { ContinuousEventRacer, createEvmNewHeadsFeed, ProviderHealthTracker } from "@lattice/provider-router";

const health = new ProviderHealthTracker();
const feeds = (["arc-testnet", "robinhood-testnet"] as const).map((key) => {
  const profile = getEvmChainProfile(key);
  return createEvmNewHeadsFeed({
    chainId: String(profile.chainId),
    expectedHexChainId: `0x${profile.chainId.toString(16)}`,
    providerId: `${key}-proof-smoke`,
    url: profile.wsUrl,
    staleAfterMs: 5_000,
    maxReconnectAttempts: 0,
    health,
  });
});

const abort = new AbortController();
const timeout = setTimeout(() => abort.abort(), 15_000);
const winners: Array<{ chainId: string; providerId: string; eventId: string }> = [];
try {
  for await (const winner of new ContinuousEventRacer().race(feeds, abort.signal)) {
    winners.push({ chainId: winner.event.chainId, providerId: winner.winnerProviderId, eventId: winner.event.eventId });
    if (winners.length >= 2) abort.abort();
  }
  console.log(JSON.stringify({ ok: true, mode: "READ_ONLY_PROOF_SMOKE", winners, health: feeds.map((feed) => ({ providerId: feed.descriptor.id, status: health.get(feed.descriptor.id).status })) }));
} catch (error) {
  console.log(JSON.stringify({ ok: false, mode: "READ_ONLY_PROOF_SMOKE", winners, error: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
