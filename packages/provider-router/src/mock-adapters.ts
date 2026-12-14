import type { EventEnvelope } from "@lattice/contracts";
import { canonicalEvmEventId, canonicalSolanaEventId } from "./canonical.js";
import type { ProviderDescriptor, ProviderEventFeed, ReadProvider } from "./types.js";

export interface EvmLogFixture {
  chainId: string;
  blockNumber: string;
  transactionHash: string;
  logIndex: number;
  eventType: EventEnvelope["eventType"];
  chainTimestamp?: string;
  payload: Record<string, unknown>;
}

export interface SolanaInstructionFixture {
  chainId: string;
  slot: string;
  signature: string;
  instructionIndex: number;
  eventType: EventEnvelope["eventType"];
  chainTimestamp?: string;
  payload: Record<string, unknown>;
}

interface MockFeedOptions<Fixture> {
  descriptor: ProviderDescriptor;
  delayMs: number;
  fixture: Fixture;
}

async function abortableDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) throw signal.reason;
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(resolve, delayMs);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timeout);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

export class MockEvmWsAdapter implements ProviderEventFeed {
  readonly descriptor: ProviderDescriptor;
  private readonly delayMs: number;
  private readonly fixture: EvmLogFixture;

  constructor(options: MockFeedOptions<EvmLogFixture>) {
    this.descriptor = options.descriptor;
    this.delayMs = options.delayMs;
    this.fixture = options.fixture;
  }

  async *events(signal: AbortSignal): AsyncIterable<EventEnvelope> {
    const startedAt = performance.now();
    await abortableDelay(this.delayMs, signal);
    const receivedAt = new Date().toISOString();
    yield {
      eventId: canonicalEvmEventId(
        this.fixture.chainId,
        this.fixture.transactionHash,
        this.fixture.logIndex,
      ),
      chainId: this.fixture.chainId,
      ecosystem: "EVM",
      eventType: this.fixture.eventType,
      source: this.descriptor.id,
      receivedAt,
      ...(this.fixture.chainTimestamp ? { chainTimestamp: this.fixture.chainTimestamp } : {}),
      blockNumberOrSlot: this.fixture.blockNumber,
      txHashOrSignature: this.fixture.transactionHash,
      eventIndex: this.fixture.logIndex,
      providerLatencyMs: performance.now() - startedAt,
      payload: this.fixture.payload,
      version: 1,
    };
  }
}

export class MockSolanaYellowstoneAdapter implements ProviderEventFeed {
  readonly descriptor: ProviderDescriptor;
  private readonly delayMs: number;
  private readonly fixture: SolanaInstructionFixture;

  constructor(options: MockFeedOptions<SolanaInstructionFixture>) {
    this.descriptor = options.descriptor;
    this.delayMs = options.delayMs;
    this.fixture = options.fixture;
  }

  async *events(signal: AbortSignal): AsyncIterable<EventEnvelope> {
    const startedAt = performance.now();
    await abortableDelay(this.delayMs, signal);
    const receivedAt = new Date().toISOString();
    yield {
      eventId: canonicalSolanaEventId(
        this.fixture.chainId,
        this.fixture.signature,
        this.fixture.instructionIndex,
      ),
      chainId: this.fixture.chainId,
      ecosystem: "SOLANA",
      eventType: this.fixture.eventType,
      source: this.descriptor.id,
      receivedAt,
      ...(this.fixture.chainTimestamp ? { chainTimestamp: this.fixture.chainTimestamp } : {}),
      blockNumberOrSlot: this.fixture.slot,
      txHashOrSignature: this.fixture.signature,
      eventIndex: this.fixture.instructionIndex,
      providerLatencyMs: performance.now() - startedAt,
      payload: this.fixture.payload,
      version: 1,
    };
  }
}

export class MockReadProvider<Request, Response> implements ReadProvider<Request, Response> {
  constructor(
    readonly descriptor: ProviderDescriptor,
    private readonly response: Response,
    private readonly delayMs = 0,
    private readonly failure?: Error,
  ) {}

  async request(_input: Request, signal: AbortSignal): Promise<Response> {
    await abortableDelay(this.delayMs, signal);
    if (this.failure) throw this.failure;
    return this.response;
  }
}
