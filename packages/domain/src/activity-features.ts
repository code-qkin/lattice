import {
  activityFeatureResultSchema,
  eventEnvelopeSchema,
  normalizedEvmSwapPayloadSchema,
  normalizedSolanaJupiterV6SwapPayloadSchema,
  type ActivityFeatureResult,
  type EventEnvelope,
} from "@lattice/contracts";

export interface ActivityFeatureOptions {
  asOf: string;
  windowSeconds: readonly number[];
}

export interface ReplaySwapReader {
  listReplaySwaps(fromInclusive: string, toInclusive: string): Promise<EventEnvelope[]>;
}

export interface ActivityFeatureSnapshotWriter {
  saveSnapshot(snapshot: ActivityFeatureResult): Promise<boolean>;
}

interface ObservedSwap {
  activityKey: string;
  ecosystem: "EVM" | "SOLANA";
  chainId: string;
  protocolFamily: "UNISWAP_V3" | "JUPITER_V6";
  eventId: string;
  observedAt: string;
  observedAtMs: number;
}

const normalizeWindows = (windows: readonly number[]): number[] => {
  if (windows.length === 0) throw new Error("At least one activity window is required");
  if (windows.some((window) => !Number.isSafeInteger(window) || window <= 0)) {
    throw new Error("Activity windows must be positive safe integers");
  }
  return [...new Set(windows)].sort((left, right) => left - right);
};

const toObservedSwap = (input: EventEnvelope): ObservedSwap => {
  const event = eventEnvelopeSchema.parse(input);
  if (event.eventType !== "SWAP")
    throw new Error(`Activity features require SWAP events: ${event.eventId}`);

  const observedAt = event.chainTimestamp ?? event.receivedAt;
  const observedAtMs = Date.parse(observedAt);

  if (event.ecosystem === "EVM") {
    const payload = normalizedEvmSwapPayloadSchema.parse(event.payload);
    return {
      activityKey: `evm:${event.chainId}:pool:${payload.poolAddress}`,
      ecosystem: "EVM",
      chainId: event.chainId,
      protocolFamily: payload.protocolFamily,
      eventId: event.eventId,
      observedAt,
      observedAtMs,
    };
  }

  const payload = normalizedSolanaJupiterV6SwapPayloadSchema.parse(event.payload);
  return {
    activityKey: `solana:${event.chainId}:amm:${payload.amm}`,
    ecosystem: "SOLANA",
    chainId: event.chainId,
    protocolFamily: payload.protocolFamily,
    eventId: event.eventId,
    observedAt,
    observedAtMs,
  };
};

export const extractActivityFeatures = (
  inputs: readonly EventEnvelope[],
  options: ActivityFeatureOptions,
): ActivityFeatureResult => {
  const asOf = eventEnvelopeSchema.shape.receivedAt.parse(options.asOf);
  const asOfMs = Date.parse(asOf);
  const windows = normalizeWindows(options.windowSeconds);
  const swaps = inputs.map(toObservedSwap);
  if (swaps.some((swap) => swap.observedAtMs > asOfMs)) {
    throw new Error("Activity events cannot occur after asOf");
  }

  const groups = new Map<string, ObservedSwap[]>();
  for (const swap of swaps) {
    const group = groups.get(swap.activityKey) ?? [];
    group.push(swap);
    groups.set(swap.activityKey, group);
  }

  const result = {
    schemaVersion: 1 as const,
    asOf,
    features: [...groups.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([activityKey, group]) => {
        const ordered = [...group].sort(
          (left, right) =>
            left.observedAtMs - right.observedAtMs || left.eventId.localeCompare(right.eventId),
        );
        const latest = ordered[ordered.length - 1];
        if (!latest) throw new Error(`Activity group is unexpectedly empty: ${activityKey}`);

        return {
          activityKey,
          ecosystem: latest.ecosystem,
          chainId: latest.chainId,
          protocolFamily: latest.protocolFamily,
          latestObservedAt: latest.observedAt,
          latestEventId: latest.eventId,
          recencySeconds: (asOfMs - latest.observedAtMs) / 1_000,
          windows: windows.map((windowSeconds) => {
            const inclusiveStartMs = asOfMs - windowSeconds * 1_000;
            const evidenceEventIds = ordered
              .filter((swap) => swap.observedAtMs >= inclusiveStartMs)
              .map((swap) => swap.eventId);
            return {
              windowSeconds,
              swapCount: evidenceEventIds.length,
              swapsPerMinute: (evidenceEventIds.length * 60) / windowSeconds,
              evidenceEventIds,
            };
          }),
        };
      }),
  };

  return activityFeatureResultSchema.parse(result);
};

export class ReplayActivityFeatureMaterializer {
  constructor(private readonly reader: ReplaySwapReader) {}

  async materialize(options: ActivityFeatureOptions): Promise<ActivityFeatureResult> {
    const asOf = eventEnvelopeSchema.shape.receivedAt.parse(options.asOf);
    const windows = normalizeWindows(options.windowSeconds);
    const fromInclusive = new Date(Date.parse(asOf) - Math.max(...windows) * 1_000).toISOString();
    const events = await this.reader.listReplaySwaps(fromInclusive, asOf);
    return extractActivityFeatures(events, { asOf, windowSeconds: windows });
  }
}

export class ReplayActivitySnapshotJob {
  private readonly materializer: ReplayActivityFeatureMaterializer;

  constructor(
    reader: ReplaySwapReader,
    private readonly writer: ActivityFeatureSnapshotWriter,
  ) {
    this.materializer = new ReplayActivityFeatureMaterializer(reader);
  }

  async run(options: ActivityFeatureOptions): Promise<{
    snapshot: ActivityFeatureResult;
    inserted: boolean;
  }> {
    const snapshot = await this.materializer.materialize(options);
    const inserted = await this.writer.saveSnapshot(snapshot);
    return { snapshot, inserted };
  }
}
