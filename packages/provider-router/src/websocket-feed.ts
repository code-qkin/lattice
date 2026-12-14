import type { EventEnvelope } from "@lattice/contracts";
import WebSocket, { type RawData } from "ws";
import { ProviderHealthTracker } from "./health.js";
import { abortableDelay } from "./rate-limiter.js";
import type { ProviderDescriptor, ProviderEventFeed } from "./types.js";

export interface WebSocketFeedOptions {
  descriptor: ProviderDescriptor;
  url: string;
  normalize: (message: unknown, receivedAt: string) => EventEnvelope | EventEnvelope[] | unknown;
  initialMessages?: unknown[];
  beforeConnect?: (signal: AbortSignal) => Promise<void>;
  onConnected?: () => void;
  health?: ProviderHealthTracker;
  heartbeatIntervalMs?: number;
  staleAfterMs?: number;
  reconnectBaseMs?: number;
  reconnectMaxMs?: number;
  maxReconnectAttempts?: number;
}

class MessageQueue {
  private readonly messages: string[] = [];
  private readonly waiters: Array<{
    resolve: (value: string) => void;
    reject: (error: Error) => void;
  }> = [];
  private failure: Error | undefined;

  push(value: string): void {
    const waiter = this.waiters.shift();
    if (waiter) waiter.resolve(value);
    else this.messages.push(value);
  }

  fail(error: Error): void {
    this.failure = error;
    for (const waiter of this.waiters.splice(0)) waiter.reject(error);
  }

  async next(signal: AbortSignal, timeoutMs: number): Promise<string> {
    const current = this.messages.shift();
    if (current !== undefined) return current;
    if (this.failure) throw this.failure;
    return new Promise<string>((resolve, reject) => {
      const waiter = {
        resolve: (value: string) => {
          cleanup();
          resolve(value);
        },
        reject: (error: Error) => {
          cleanup();
          reject(error);
        },
      };
      const removeWaiter = () => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
      };
      const onAbort = () => waiter.reject(asError(signal.reason));
      const timeout = setTimeout(() => {
        removeWaiter();
        reject(new Error("WebSocket feed became stale"));
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timeout);
        removeWaiter();
        signal.removeEventListener("abort", onAbort);
      };
      this.waiters.push(waiter);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export class ResilientWebSocketFeed implements ProviderEventFeed {
  readonly descriptor: ProviderDescriptor;
  private readonly health: ProviderHealthTracker;
  private readonly heartbeatIntervalMs: number;
  private readonly staleAfterMs: number;
  private readonly reconnectBaseMs: number;
  private readonly reconnectMaxMs: number;
  private readonly maxReconnectAttempts: number;

  constructor(private readonly options: WebSocketFeedOptions) {
    this.descriptor = options.descriptor;
    this.health = options.health ?? new ProviderHealthTracker();
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 10_000;
    this.staleAfterMs = options.staleAfterMs ?? 30_000;
    this.reconnectBaseMs = options.reconnectBaseMs ?? 250;
    this.reconnectMaxMs = options.reconnectMaxMs ?? 10_000;
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? Number.POSITIVE_INFINITY;
    this.health.register(this.descriptor.id, this.descriptor.ecosystem);
  }

  updateHeadLag(headLag: number): void {
    this.health.updateChainState(this.descriptor.id, headLag, true);
  }

  async *events(signal: AbortSignal): AsyncIterable<EventEnvelope | unknown> {
    let reconnectAttempt = 0;
    while (!signal.aborted && reconnectAttempt <= this.maxReconnectAttempts) {
      let socket: WebSocket | undefined;
      let heartbeat: NodeJS.Timeout | undefined;
      let pingStartedAt: number | undefined;
      try {
        await this.options.beforeConnect?.(signal);
        socket = new WebSocket(this.options.url, { handshakeTimeout: this.staleAfterMs });
        const queue = new MessageQueue();
        socket.on("message", (data: RawData) => queue.push(data.toString()));
        socket.on("pong", () => {
          if (pingStartedAt === undefined) return;
          this.health.recordSuccess(this.descriptor.id, performance.now() - pingStartedAt);
          pingStartedAt = undefined;
        });
        socket.on("error", (error) => queue.fail(error));
        socket.on("close", () => queue.fail(new Error("WebSocket connection closed")));
        await waitForOpen(socket, signal);
        this.options.onConnected?.();
        for (const message of this.options.initialMessages ?? []) {
          socket.send(JSON.stringify(message));
        }
        this.health.updateChainState(this.descriptor.id, this.health.get(this.descriptor.id).headLag, true);
        heartbeat = setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            pingStartedAt = performance.now();
            socket.ping();
          }
        }, this.heartbeatIntervalMs);

        while (!signal.aborted) {
          const raw = await queue.next(signal, this.staleAfterMs);
          try {
            const decoded: unknown = JSON.parse(raw);
            const normalized = this.options.normalize(decoded, new Date().toISOString());
            if (normalized === undefined) continue;
            this.health.recordSuccess(this.descriptor.id);
            reconnectAttempt = 0;
            if (Array.isArray(normalized)) {
              for (const event of normalized) yield event;
            } else {
              yield normalized;
            }
          } catch (error) {
            this.health.recordFailure(this.descriptor.id);
            if (error instanceof SyntaxError) continue;
            continue;
          }
        }
      } catch (error) {
        if (signal.aborted) return;
        reconnectAttempt += 1;
        this.health.recordFailure(this.descriptor.id);
        this.health.updateChainState(this.descriptor.id, this.health.get(this.descriptor.id).headLag, false);
        if (reconnectAttempt > this.maxReconnectAttempts) {
          throw error;
        }
        const delayMs = Math.min(
          this.reconnectMaxMs,
          this.reconnectBaseMs * 2 ** Math.max(0, reconnectAttempt - 1),
        );
        await abortableDelay(delayMs, signal);
      } finally {
        if (heartbeat) clearInterval(heartbeat);
        socket?.terminate();
      }
    }
  }
}

function asError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value ?? "Operation aborted"));
}

async function waitForOpen(socket: WebSocket, signal: AbortSignal): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const onOpen = () => {
      cleanup();
      resolve();
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const onAbort = () => {
      cleanup();
      reject(signal.reason);
    };
    const cleanup = () => {
      socket.off("open", onOpen);
      socket.off("error", onError);
      signal.removeEventListener("abort", onAbort);
    };
    socket.once("open", onOpen);
    socket.once("error", onError);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
