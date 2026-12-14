# Roadmap

- **M0 Foundation (complete):** monorepo, contracts, config, database, Redis dedupe, NATS queue, observability, Docker definition, tests, synthetic flow.
- **M1 Chain infrastructure (complete):** provider router, EVM/Solana adapter contracts, WebSockets, racing/failover, provider health, canonical event IDs, latency tracking.
- **M2 Real-time ingestion (complete for MVP scope):** EVM V3 pool discovery and enriched swaps plus decoded Jupiter v6 swaps are normalized, raced, deduplicated, persisted, and exposed through the replay-scoped dashboard API.
- **M3 Activity intelligence (in progress):** deterministic cross-chain activity features, immutable PostgreSQL snapshots, read-only activity/decision/trend/opportunity APIs, replay materialization, and conservative liquidity-flow contracts/extraction are complete for the offline MVP scope. LP yield/APY, wallet PnL, and execution eligibility remain outstanding.
- **M4-M6 Intelligence:** add trends, propagation, gems, and structured research in bounded slices.
- **M7 Paper execution (foundation substantially complete):** deterministic fills, fee/slippage handling, risk gates, portfolio accounting, auditable sessions, durable portfolio/performance snapshots, read-only APIs, and deterministic performance calculation are implemented.
- **M8-M10 Guarded execution and strategies:** M8 has the first end-to-end candidate-to-paper-performance loop; next is replay-batch evaluation and persisted run summaries, then guarded Solana/EVM routes and reviewed strategy modules.
- **M11 Analytics and learning.**
- **M12 Complete operator terminal integration.**

The project stops for review after every milestone.

Broad token/NFT streams, production Yellowstone, unbounded ingestion, and production-grade reorg reconciliation remain deferred by `MVP_SCOPE.md`; they are not implied by the M2 completion status.
