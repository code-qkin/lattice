import pino, { type Logger } from "pino";
import { Counter, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export function createLogger(service: string, level = "info"): Logger {
  return pino({
    level,
    base: { service },
    redact: {
      paths: ["privateKey", "seedPhrase", "mnemonic", "authorization", "*.privateKey", "*.seedPhrase"],
      censor: "[REDACTED]",
    },
  });
}

export function createMetrics(service: string) {
  const registry = new Registry();
  registry.setDefaultLabels({ service });
  collectDefaultMetrics({ register: registry, prefix: "lattice_" });

  const eventsProcessed = new Counter({
    name: "lattice_events_processed_total",
    help: "Number of normalized events processed",
    labelNames: ["event_type", "result"] as const,
    registers: [registry],
  });

  const processingLatency = new Histogram({
    name: "lattice_event_processing_seconds",
    help: "Time spent validating, deduplicating, and persisting an event",
    labelNames: ["event_type"] as const,
    registers: [registry],
    buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
  });

  return { registry, eventsProcessed, processingLatency };
}
