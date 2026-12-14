# M1 chain-infrastructure slice report

Status: Complete as of 2026-09-09. External Base and Solana provider racing, health, recovery, canonicalization, and durable deduplication have been live-tested.

## Implemented

- `@lattice/provider-router` package with chain-neutral provider descriptors and contracts.
- Canonical EVM IDs: `evm:<chainId>:<lowercaseTxHash>:<logIndex>`.
- Canonical Solana IDs: `solana:<chainId>:<case-sensitiveSignature>:<instructionIndex>`.
- Mock EVM WebSocket and Solana Yellowstone adapters producing the shared event envelope.
- Event Racer that starts feeds concurrently, ignores schema-invalid or non-canonical events, accepts the first valid event, and aborts slower feeds.
- Read routing policies: `FASTEST`, `FALLBACK`, and `QUORUM`.
- Adaptive provider health records with latency EWMA, success/failure counts, head lag, WebSocket state, status, score, and ranking.
- `BROADCAST` is deliberately rejected by the read router. It remains reserved for the future execution router.
- `pnpm demo:m1` races mock EVM and Solana providers and publishes both winners to the existing JetStream pipeline.
- Resilient WebSocket transport with heartbeat pings, stale-feed detection, bounded exponential reconnect backoff, and malformed-frame isolation.
- Chain-specific WebSocket normalizers for EVM logs and Solana instructions.
- Per-provider token-bucket rate limiting integrated into read routing.
- `pnpm demo:m1:ws` runs four real local socket connections and sends only the two race winners into JetStream.
- `@lattice/ingestor` provides an opt-in Base `newHeads` adapter. It validates `eth_chainId`, subscribes with `eth_subscribe`, normalizes block headers, and publishes them to JetStream.
- PublicNode and dRPC Base WebSocket feeds can stay connected concurrently behind configuration. The continuous Event Racer accepts the first canonical block and drops later provider copies before JetStream.
- Read-only dashboard API endpoints expose recent external events and persisted provider race winners from PostgreSQL.
- The ingestor publishes expiring provider-health snapshots to Redis every two seconds. The API merges connection health from Redis with race history from PostgreSQL, so a healthy losing provider is not mislabeled as disconnected.
- WebSocket latency is measured from ping/pong round trips rather than elapsed connection age.
- The read-only Solana adapter validates the mainnet genesis hash over HTTP, subscribes to the stable `slotSubscribe` WebSocket method, assigns canonical IDs as `solana:<chainId>:slot:<slot>`, and runs concurrently with the Base feed race.
- The Solana ingestor accepts an optional independent secondary RPC/WebSocket pair. Configuration rejects enabling the feed without both URLs, and each provider validates its own genesis hash before connecting.
- The ingestor loads the ignored workspace `.env` with Node's native environment-file loader. Existing process variables retain precedence, which permits controlled failover tests without changing stored credentials.
- Live Feed and Providers now render real backend data and refresh automatically. Unbuilt intelligence and trading modules are explicitly labeled as preview data and use purpose-specific board, timeline, or ledger layouts.
- The external feed is disabled by default and has no wallet, signer, transaction, or execution capability.

## Live proof

The local Docker-backed run produced:

- EVM winner `mock-evm-ws-b` -> `evm:8453:0xmtsept61:0`.
- Solana winner `mock-yellowstone-b` -> `solana:mainnet-beta:M1mtsept61:1`.
- Both events were accepted by the durable worker.
- PostgreSQL contains exactly the two expected rows with their winning provider sources.
- Redis contains a deduplication claim with value `1` for each event.

The local WebSocket transport run additionally produced:

- EVM winner `local-evm-ws-b` -> `evm:8453:0xwsmtslcbya:0`.
- Solana winner `local-solana-ws-b` -> `solana:mainnet-beta:WSmtslcbya:0`.
- Both normalized events were accepted by the worker, persisted with `transport=local-websocket`, and claimed in Redis.
- Both winning providers reported healthy status, zero failures, and a 100% observed success rate.

The one-head external Base probe additionally produced:

- Provider `publicnode-base-ws` validated Base chain ID `8453`.
- Base block `51039658` normalized to `evm:8453:block:0x223bc2e72b648c81b4f199e9ff6983878cda17d2438316eda7d16e54da662d4e`.
- Provider health reported one success, zero failures, and healthy status.
- The event traversed JetStream and the durable worker, then appeared in PostgreSQL `normalized_events` with the expected provider and block number.
- A second external probe validated dRPC on Base block `51042347` with one success and zero failures.
- The continuous two-provider race produced and persisted changing Base heads approximately every two seconds, with PublicNode winning the observed sample and dRPC remaining connected as the independently validated standby.
- A controlled live failover pointed the primary PublicNode slot at an unreachable local address. dRPC immediately became the continuous winner while Redis reported PublicNode `down` and disconnected.
- After restoring PublicNode, both feeds returned to connected/healthy status and PublicNode resumed winning. PostgreSQL reported zero duplicate canonical event IDs across failure and recovery.

The external Solana baseline additionally produced:

- Provider `solana-public-mainnet-ws` validated the expected mainnet genesis hash before opening its subscription.
- Live mainnet slots starting at `445580505` normalized to canonical IDs such as `solana:mainnet-beta:slot:445580505`.
- Solana and Base events continued concurrently through JetStream and the durable worker.
- Redis reported the Solana provider connected and healthy, while the dashboard API exposed all three active read providers.
- PostgreSQL contained 260 Solana baseline rows and 260 distinct Solana event IDs in the verification sample.
- A local forced-takeover test made the primary return a foreign genesis hash. Its WebSocket was never opened, it was marked down, and the secondary won with canonical slot `501`.
- A proposed public dRPC live secondary was rejected after its endpoint returned `chain is not available on free plan`; it is not shipped as a working default.
- The credentialed Helius mainnet endpoint and Solana public mainnet endpoint both validated the expected genesis hash, connected concurrently, and each won real slots during the restored race.
- During controlled live failover, the public primary was pointed at a closed local port. Redis reported it down after seven failed attempts while Helius remained healthy and continuously published slots.
- After restoration, both providers returned to connected/healthy status with zero observed feed failures. PostgreSQL contained 14,206 Solana rows and 14,206 distinct canonical IDs, including 605 Helius-winning rows, in the verification sample.

## Verification

- Provider-router focused tests include continuous deduplication, EVM and Solana JSON-RPC validation, canonical Solana slot IDs, stale reconnect, and malformed-frame recovery.
- Ingestor socket tests cover Base and Solana. They assert that adapters issue only read/subscription methods and never transaction submission methods.
- Full workspace lint: 11/11 tasks passed.
- Full workspace typecheck: 11/11 tasks passed.
- Full workspace test graph: 18/18 tasks passed.
- Full workspace build: 11/11 packages passed.
- No wallet, signer, private key, execution route, or live-capital behavior was introduced.

## Honest boundary

This completes M1's chain-infrastructure acceptance surface: two read-only external Base feeds and two read-only external Solana feeds, concurrent racing, takeover/recovery, health visibility, canonical IDs, and durable deduplication. It does not prove production capacity. Public endpoints have no project-specific SLA; sustained-load testing, long-running soak, quota exhaustion, geographic failover, head-lag comparison, and real Yellowstone ingestion remain outstanding. Execution, signing, custody, and live-capital paths remain intentionally out of scope. Per the roadmap, work stops here for review before M2 begins domain-level streams for swaps, pools, launches/mints, NFT activity, and liquidity.
