# MVP scope and status

## Current status

The MVP is a read-only, replay-first multichain research loop. Its supported modes are
`RESEARCH`, `REPLAY`, and bounded `PROOF_RUN`. Execution is disabled, and configuration
rejects attempts to enable it.

External Base and Solana feeds are disabled by default. They cannot start unless a
proof run is explicitly enabled in the distinct `PROOF_RUN` mode, every enabled
provider is allowlisted by ecosystem, provider ID, and endpoint origin, and finite
event and duration caps pass validation. `REPLAY` cannot start external feeds. With
no enabled feed, the ingestor exits before connecting to infrastructure or a provider.
The Solana proof-run feed defaults to Jupiter v6 transaction subscriptions; the legacy
slot-only feed remains selectable for transport diagnostics.

## MVP target

The release target is strict normalization, deduplication and persistence for EVM V3
pool/swaps plus decoded Jupiter v6 Anchor swap events on Solana; deterministic activity
scoring; deterministic risk verdicts; `WATCH`, `IGNORE`, and optional fixture-only
`PAPER` decisions; and an auditable API/dashboard backed by those results.

## Deferred

- Wallets, signing, transaction submission, and live execution.
- Unbounded or unattended external ingestion.
- Generic Solana protocol coverage, production Yellowstone, and broad token/NFT streams.
- Full backfill and production-grade reorg reconciliation.
- Smart-wallet PnL, social narratives, AI theses, and profitability claims.
- Strategy catalogs, Jito/private relays, and autonomous execution.
