# M0 Foundation report

Status: Complete and ready for review on 2026-09-08.

## Repository shape

```text
apps/
  web/       operator dashboard
  api/       Fastify control API and event ingress
  worker/    durable event consumer and synthetic demo
packages/
  config/ contracts/ database/ domain/ event-bus/ observability/
docs/
  ADRS/ MASTER_SPEC.md and subsystem guidance
docker-compose.yml
pnpm-workspace.yaml
turbo.json
```

## Decisions

- TypeScript-first pnpm/Turborepo workspace.
- Fastify instead of NestJS to keep early service boundaries explicit and lightweight.
- Drizzle instead of Prisma to keep SQL behavior visible.
- PostgreSQL is durable history; Redis is ephemeral coordination/deduplication.
- NATS JetStream is the typed event backbone with durable, explicit-ack consumers.
- Zod validates process boundaries; Pino logs redact secret-shaped fields; metrics are Prometheus-compatible.

## Working software

- Existing dashboard preserved under `apps/web` and running at `http://localhost:3000/`.
- API health, metrics, safe system-overview, and validated event-ingress routes.
- Worker adapters for JetStream, Redis deduplication, and PostgreSQL persistence.
- Generated initial SQL migration for `normalized_events`.
- In-memory adapters and a synthetic provider-race demo.

## Verification

- `pnpm lint`: 9/9 packages passed with zero warnings/errors.
- `pnpm typecheck`: 9/9 packages passed.
- `pnpm test`: 15/15 Turbo tasks passed; 7 executable unit/integration assertions passed.
- `pnpm build`: 9/9 packages passed.
- `pnpm demo`: two copies received, first accepted, second rejected as duplicate, one persisted.
- Live Docker integration: PostgreSQL, Redis, and NATS JetStream healthy; schema migration applied; duplicate API submissions produced one JetStream message, one Redis dedupe marker, and exactly one PostgreSQL row.
- Invalid event envelopes return HTTP 400 with `INVALID_EVENT_ENVELOPE`.
- Browser: page rendered, no error overlay, navigation to Live Feed worked, and no console warnings/errors remained after the chart sizing fix.

## Commands

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm demo
pnpm dev:web
```

With Docker available:

```bash
docker compose up -d
pnpm db:migrate
pnpm dev:api
pnpm dev:worker
```

## Limitations

- The live adapters have passed a local integration proof, but restart recovery, sustained-load, and failure-injection testing remain outstanding.
- Chain providers, WebSockets, EVM/Solana adapters, provider racing, and provider-health scoring belong to M1.
- No signer, wallet, private key, transaction builder, execution route, strategy, or live-capital behavior exists.
- The dashboard still uses realistic fixtures and has an existing production chunk-size warning above 500 kB.

## Next milestone

Stop for review. If approved, M1 begins with chain-neutral provider contracts, canonical ID rules, mocked EVM/Solana adapters, racing/failover policies, health scoring, and latency instrumentation before any paid provider is connected.
