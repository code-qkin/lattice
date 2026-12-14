# ADR 0001: M0 application stack

Status: Accepted

## Decision

Use TypeScript in a pnpm/Turborepo workspace; Fastify for the API; Drizzle with PostgreSQL for durable data; Redis for ephemeral coordination/deduplication; NATS JetStream for typed event transport; Zod at process boundaries; Pino and Prometheus-compatible metrics for observability.

## Rationale

Fastify is smaller and less prescriptive than NestJS, which suits a system whose domain boundaries are still being discovered. Drizzle keeps SQL and schema behavior visible, important for latency and analytics work. NATS JetStream fits fan-out streaming and replay better than treating a job queue as the permanent event backbone. Redis remains available for BullMQ later where delayed jobs, retries, or scheduled cold-path work are the actual requirement.

## Consequences

Services must keep domain logic independent of Fastify, NATS, Redis, and Drizzle. The event bus is not the database, Redis is not the historical record, and direct cross-service database coupling should be avoided as the system grows.
