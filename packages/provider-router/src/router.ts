import { ProviderHealthTracker } from "./health.js";
import { ProviderRateLimiter } from "./rate-limiter.js";
import type {
  ProviderAttempt,
  ReadProvider,
  RouteResult,
  RoutingPolicy,
} from "./types.js";

export interface RouteOptions<Response> {
  policy: RoutingPolicy;
  validate?: (value: Response) => boolean;
  quorum?: number;
  fingerprint?: (value: Response) => string;
}

export class ProviderRouter<Request, Response> {
  private readonly providersById = new Map<string, ReadProvider<Request, Response>>();

  constructor(
    providers: readonly ReadProvider<Request, Response>[],
    private readonly health: ProviderHealthTracker,
    private readonly rateLimiter?: ProviderRateLimiter,
  ) {
    for (const provider of providers) {
      this.providersById.set(provider.descriptor.id, provider);
      this.health.register(provider.descriptor.id, provider.descriptor.ecosystem);
    }
  }

  async route(input: Request, options: RouteOptions<Response>): Promise<RouteResult<Response>> {
    if (options.policy === "BROADCAST") {
      throw new Error("BROADCAST is restricted to the execution router and is unavailable for reads");
    }
    const providers = this.rankedProviders();
    if (providers.length === 0) throw new Error("No providers are configured");
    if (options.policy === "FASTEST") return this.fastest(input, providers, options.validate);
    if (options.policy === "FALLBACK") return this.fallback(input, providers, options.validate);
    return this.quorum(input, providers, options);
  }

  private rankedProviders(): ReadProvider<Request, Response>[] {
    return this.health
      .rank([...this.providersById.keys()])
      .map((id) => this.providersById.get(id))
      .filter((provider): provider is ReadProvider<Request, Response> => provider !== undefined);
  }

  private async fastest(
    input: Request,
    providers: ReadProvider<Request, Response>[],
    validate: ((value: Response) => boolean) | undefined,
  ): Promise<RouteResult<Response>> {
    const controller = new AbortController();
    const attempts: ProviderAttempt[] = [];
    try {
      const winner = await Promise.any(
        providers.map(async (provider) => {
          const result = await this.attempt(provider, input, controller.signal, validate, attempts);
          if (!result.valid) throw new Error(`Invalid response from ${provider.descriptor.id}`);
          return { value: result.value, providerId: provider.descriptor.id };
        }),
      );
      controller.abort();
      return { policy: "FASTEST", value: winner.value, providerIds: [winner.providerId], attempts };
    } finally {
      controller.abort();
    }
  }

  private async fallback(
    input: Request,
    providers: ReadProvider<Request, Response>[],
    validate: ((value: Response) => boolean) | undefined,
  ): Promise<RouteResult<Response>> {
    const attempts: ProviderAttempt[] = [];
    for (const provider of providers) {
      const result = await this.attempt(provider, input, new AbortController().signal, validate, attempts);
      if (result.valid) {
        return { policy: "FALLBACK", value: result.value, providerIds: [provider.descriptor.id], attempts };
      }
    }
    throw new Error("All fallback providers failed or returned invalid responses");
  }

  private async quorum(
    input: Request,
    providers: ReadProvider<Request, Response>[],
    options: RouteOptions<Response>,
  ): Promise<RouteResult<Response>> {
    const required = options.quorum ?? Math.floor(providers.length / 2) + 1;
    if (required < 1 || required > providers.length) throw new Error("Invalid quorum size");
    const fingerprint = options.fingerprint ?? ((value: Response) => JSON.stringify(value));
    const attempts: ProviderAttempt[] = [];
    const results = await Promise.all(
      providers.map(async (provider) => ({
        provider,
        result: await this.attempt(provider, input, new AbortController().signal, options.validate, attempts),
      })),
    );
    const groups = new Map<string, { value: Response; providerIds: string[] }>();
    for (const { provider, result } of results) {
      if (!result.valid) continue;
      const key = fingerprint(result.value);
      const group = groups.get(key) ?? { value: result.value, providerIds: [] };
      group.providerIds.push(provider.descriptor.id);
      groups.set(key, group);
    }
    const winner = [...groups.values()].find((group) => group.providerIds.length >= required);
    if (!winner) throw new Error(`No response reached quorum ${required}`);
    return { policy: "QUORUM", value: winner.value, providerIds: winner.providerIds, attempts };
  }

  private async attempt(
    provider: ReadProvider<Request, Response>,
    input: Request,
    signal: AbortSignal,
    validate: ((value: Response) => boolean) | undefined,
    attempts: ProviderAttempt[],
  ): Promise<{ valid: true; value: Response } | { valid: false }> {
    const startedAt = performance.now();
    try {
      await this.rateLimiter?.acquire(provider.descriptor.id, signal);
      const value = await provider.request(input, signal);
      const latencyMs = performance.now() - startedAt;
      const valid = validate?.(value) ?? true;
      attempts.push({ providerId: provider.descriptor.id, latencyMs, outcome: valid ? "success" : "invalid" });
      if (valid) this.health.recordSuccess(provider.descriptor.id, latencyMs);
      else this.health.recordFailure(provider.descriptor.id);
      return valid ? { valid: true, value } : { valid: false };
    } catch (error) {
      const latencyMs = performance.now() - startedAt;
      const cancelled = signal.aborted;
      attempts.push({
        providerId: provider.descriptor.id,
        latencyMs,
        outcome: cancelled ? "cancelled" : "failure",
        error: error instanceof Error ? error.message : String(error),
      });
      if (!cancelled) this.health.recordFailure(provider.descriptor.id);
      return { valid: false };
    }
  }
}
