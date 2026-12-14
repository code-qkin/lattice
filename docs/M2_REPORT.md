# M2 Real-Time Ingestion Report

Status: **complete for the replay-first MVP scope**

## Completed slice: normalized EVM V3 swaps

- Added a strict, versioned normalized payload for Uniswap V3-compatible swap logs.
- Preserved all on-chain integer values as decimal strings, avoiding JavaScript precision loss.
- Decoded pool, indexed sender and recipient, signed token deltas, square-root price, liquidity, and signed tick.
- Added topic-filtered `eth_subscribe` requests with optional pool allowlists.
- Added chain-ID and subscription-ID validation before accepting notifications.
- Produced canonical EVM event IDs through the existing deduplication contract.
- Kept token addresses out of swap payloads because they are not present in the swap log; those will come from the reviewed pool registry.

## Completed slice: verified EVM pool registry

- Added strict normalization for Uniswap V3-compatible `PoolCreated` factory logs.
- Restricted pool discovery to explicitly configured factory addresses.
- Added a PostgreSQL `evm_pools` registry keyed by chain and pool address.
- Added an in-memory registry for deterministic offline tests.
- Enriched swaps with token0, token1, and fee tier only after a matching verified pool exists.
- Wired pool projection and swap enrichment into the worker before normalized-event persistence.

## Completed slice: decoded Jupiter v6 swaps

- Added an exact, versioned Jupiter v6 swap payload with u64-safe decimal amounts.
- Decoded the 128-byte Anchor `SwapEvent` CPI and rejected failed, truncated, or discriminator-mismatched transactions.
- Parsed bounded Helius-compatible transaction notifications while retaining the legacy slot feed for transport diagnostics.
- Wired the Jupiter feed into the Solana event racer without enabling any external provider by default.

## Verification

- Contract schema tests cover exact large integers and strict rejection of invented or imprecise fields.
- Decoder tests cover positive and negative deltas, signed int24 extension, topic filtering, factory allowlisting, chain validation, and subscription validation.
- The end-to-end fixture covers factory log to registry record to enriched swap.
- The dual-chain acceptance fixture covers EVM pool creation, enriched EVM swaps, Jupiter swaps, and duplicate rejection.
- A local durable acceptance run verified each canonical fixture exactly once through the replay API, NATS JetStream, Redis dedupe, PostgreSQL, and dashboard API.
- The durable run exposed and fixed a strict PostgreSQL row-boundary mismatch and added delayed retry plus dedupe-claim release on persistence failure.
- Targeted domain, worker, database, event-bus, API, and provider-router checks pass without connecting to an external RPC.

## Safety and cost state

- Base primary and secondary WebSocket feeds are disabled.
- Solana primary and secondary WebSocket feeds are disabled.
- The chain ingestor is stopped, so this slice consumes no provider credits.
- `REPLAY` is forced offline and loopback-only; external feeds require the distinct `PROOF_RUN` mode.
- Proof runs require exact ecosystem/provider/endpoint-origin profiles plus finite time and event caps.
- Execution is rejected by configuration and remains unavailable in every mode.

## Deferred beyond the MVP M2 boundary

- Broad token deployment/mint, NFT, and liquidity protocol coverage.
- Production Yellowstone ingestion and unattended external feeds.
- Full backfill and production-grade EVM reorg reconciliation.
- Production capacity, geographic failover, provider SLA, and sustained-load claims.

## Next milestone

M3 begins with deterministic activity scoring over persisted swaps and produces auditable `WATCH` or `IGNORE` research decisions. It does not add signing or execution.
