import {
  eventEnvelopeSchema,
  evmPoolRecordSchema,
  normalizedEvmPoolCreatedPayloadSchema,
  normalizedEvmSwapPayloadSchema,
  type EventEnvelope,
  type EvmPoolRecord,
} from "@lattice/contracts";

export interface EvmPoolRegistry {
  get(chainId: string, poolAddress: string): Promise<EvmPoolRecord | undefined>;
  upsert(pool: EvmPoolRecord): Promise<void>;
}

export class MemoryEvmPoolRegistry implements EvmPoolRegistry {
  private readonly pools = new Map<string, EvmPoolRecord>();

  async get(chainId: string, poolAddress: string): Promise<EvmPoolRecord | undefined> {
    return this.pools.get(poolKey(chainId, poolAddress));
  }

  async upsert(pool: EvmPoolRecord): Promise<void> {
    const verified = evmPoolRecordSchema.parse(pool);
    this.pools.set(poolKey(verified.chainId, verified.poolAddress), verified);
  }
}

export class EvmPoolRegistryProjector {
  constructor(private readonly registry: EvmPoolRegistry) {}

  async apply(input: EventEnvelope): Promise<EventEnvelope> {
    const event = eventEnvelopeSchema.parse(input);
    if (event.ecosystem !== "EVM") return event;

    if (event.eventType === "POOL_CREATED") {
      const payload = normalizedEvmPoolCreatedPayloadSchema.parse(event.payload);
      if (!event.blockNumberOrSlot) throw new Error("PoolCreated event is missing block number");
      await this.registry.upsert(
        evmPoolRecordSchema.parse({
          ...payload,
          chainId: event.chainId,
          createdEventId: event.eventId,
          createdBlockNumber: event.blockNumberOrSlot,
        }),
      );
      return event;
    }

    if (event.eventType !== "SWAP") return event;
    const payload = normalizedEvmSwapPayloadSchema.parse(event.payload);
    const pool = await this.registry.get(event.chainId, payload.poolAddress);
    if (!pool) return event;
    if (pool.protocolFamily !== payload.protocolFamily) {
      throw new Error("Swap protocol family does not match registered pool");
    }

    return eventEnvelopeSchema.parse({
      ...event,
      payload: normalizedEvmSwapPayloadSchema.parse({
        ...payload,
        token0: pool.token0,
        token1: pool.token1,
        feeTier: pool.feeTier,
      }),
    });
  }
}

function poolKey(chainId: string, poolAddress: string): string {
  return `${chainId}:${poolAddress.toLowerCase()}`;
}
