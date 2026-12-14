# Architecture

Lattice separates the operator UI, control API, asynchronous processing, and shared packages. The hot path remains deterministic; AI research belongs to a later cold path and will never hold signing authority.

```text
provider copies -> typed event bus -> schema validation -> dedupe -> persistence
                                                |
                                                +-> later: strategy/risk/execution
```

## M0 boundaries

- `apps/web`: existing Vinext/React operator terminal, kept compatible with OpenAI Sites.
- `apps/api`: Fastify control-plane API and event ingress.
- `apps/worker`: event consumer, Redis deduplication, PostgreSQL persistence, synthetic demo.
- `packages/contracts`: canonical Zod schemas shared by producers and consumers.
- `packages/config`: fail-fast environment validation.
- `packages/database`: Drizzle schema and repository.
- `packages/event-bus`: NATS JetStream and in-memory adapters.
- `packages/domain`: infrastructure-neutral event-processing rules.
- `packages/observability`: redacted Pino logs and Prometheus-compatible metrics.
- `packages/provider-router`: canonical chain IDs, mock EVM/Solana feed adapters, resilient WebSocket transport, event racing, rate-limited read routing policies, and provider health scoring.

PostgreSQL is the durable system of record. Redis holds short-lived coordination state such as dedupe claims. NATS JetStream transports normalized events and protects producers from worker availability. These roles are deliberately separate.

## Safety boundary

M0 exposes no signer, wallet, transaction route, paid provider, or execution endpoint. `/api/v1/system/overview` reports `RESEARCH` and `liveExecutionEnabled: false`.
