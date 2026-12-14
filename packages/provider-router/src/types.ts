import type { EventEnvelope } from "@lattice/contracts";

export type Ecosystem = "EVM" | "SOLANA";
export type ReadRoutingPolicy = "FASTEST" | "FALLBACK" | "QUORUM";
export type RoutingPolicy = ReadRoutingPolicy | "BROADCAST";
export type ProviderKind = "EVM_WS" | "EVM_RPC" | "SOLANA_YELLOWSTONE" | "SOLANA_WS" | "SOLANA_RPC";

export interface ProviderDescriptor {
  id: string;
  ecosystem: Ecosystem;
  kind: ProviderKind;
  region: string;
  requestCapacityPerSecond?: number;
  rateLimitRemaining?: number;
}

export interface ReadProvider<Request, Response> {
  descriptor: ProviderDescriptor;
  request(input: Request, signal: AbortSignal): Promise<Response>;
}

export interface ProviderEventFeed {
  descriptor: ProviderDescriptor;
  events(signal: AbortSignal): AsyncIterable<EventEnvelope | unknown>;
}

export interface ProviderAttempt {
  providerId: string;
  latencyMs: number;
  outcome: "success" | "invalid" | "failure" | "cancelled";
  error?: string;
}

export interface RouteResult<Response> {
  policy: ReadRoutingPolicy;
  value: Response;
  providerIds: string[];
  attempts: ProviderAttempt[];
}
