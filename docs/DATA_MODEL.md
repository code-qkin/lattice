# Data model

M0 persists normalized events with a canonical `event_id`, chain/ecosystem, event type, source, receive and chain timestamps, block or slot, transaction identifier, event index, provider latency, version, and JSON payload.

The canonical ID is the database primary key and the Redis dedupe key. PostgreSQL therefore remains a second idempotency boundary if Redis state expires or is unavailable during recovery. Domain entities for providers, wallets, assets, opportunities, positions, and strategy outcomes are deferred to the milestones that prove their requirements.
