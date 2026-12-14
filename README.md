# Lattice

Production-oriented multichain intelligence research platform. **M2 Real-Time Ingestion is complete for the replay-first MVP scope.** The repository remains locked to read-only research behavior: there is no wallet integration, transaction signing, or live execution.

## Quick start

```bash
pnpm install
pnpm test
pnpm demo
pnpm dev:web
```

Infrastructure-backed API and worker development additionally require PostgreSQL, Redis, and NATS JetStream:

```bash
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm dev:api
pnpm dev:worker
```

External chain feeds are opt-in and remain disabled in `.env` during offline development. Enable only the provider being tested, then run `pnpm dev:ingestor`; credentialed providers may consume paid credits. A second Solana feed is supported through `SOLANA_WS_SECONDARY_ENABLED`, `SOLANA_RPC_SECONDARY_URL`, and `SOLANA_WS_SECONDARY_URL`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), the permanent [master specification](docs/MASTER_SPEC.md), the strict [MVP scope](docs/MVP_SCOPE.md), and the current [M2 report](docs/M2_REPORT.md).

## Branching & Deployment Workflow

This repository follows a three-environment release flow:

- **`dev`** — Active development and feature integration (offline/replay feeds, local infrastructure).
- **`staging`** — Pre-production verification environment mirroring production settings with staging secrets.
- **`main`** — Protected production branch; updated via pull requests from `staging` once CI (`typecheck`, `test`, `build`) passes.
