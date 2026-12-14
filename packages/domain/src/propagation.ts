export interface PropagationObservation {
  correlationKey: string;
  ecosystem: "EVM" | "SOLANA";
  observedAt: string;
  evidenceEventIds: string[];
}
export interface PropagationSignal {
  correlationKey: string;
  status: "PROPAGATING" | "SINGLE_ECOSYSTEM";
  ecosystems: string[];
  evidenceEventIds: string[];
}
export function detectPropagation(
  observations: readonly PropagationObservation[],
): PropagationSignal[] {
  const groups = new Map<string, PropagationObservation[]>();
  for (const observation of observations)
    groups.set(observation.correlationKey, [
      ...(groups.get(observation.correlationKey) ?? []),
      observation,
    ]);
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([correlationKey, entries]) => {
      const ecosystems = [...new Set(entries.map((entry) => entry.ecosystem))].sort();
      return {
        correlationKey,
        status: ecosystems.length > 1 ? "PROPAGATING" : "SINGLE_ECOSYSTEM",
        ecosystems,
        evidenceEventIds: [...new Set(entries.flatMap((entry) => entry.evidenceEventIds))].sort(),
      };
    });
}
