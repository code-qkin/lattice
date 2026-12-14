import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const rootEnvPath = fileURLToPath(new URL("../../../.env", import.meta.url));
const localEnvPath = fileURLToPath(new URL("../../../.env.local", import.meta.url));

const booleanFromEnv = z
  .enum(["true", "false"])
  .default("true")
  .transform((value) => value === "true");

const disabledByDefault = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const commaSeparated = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );

export type ProviderProfile = `EVM|${string}|${string}` | `SOLANA|${string}|${string}|${string}`;

function endpointOrigin(value: string): string {
  const url = new URL(value);
  return `${url.protocol}//${url.host}`;
}

export function evmProviderProfile(providerId: string, websocketUrl: string): ProviderProfile {
  return `EVM|${providerId}|${endpointOrigin(websocketUrl)}`;
}

export function solanaProviderProfile(
  providerId: string,
  websocketUrl: string,
  rpcUrl: string,
): ProviderProfile {
  return `SOLANA|${providerId}|${endpointOrigin(websocketUrl)}|${endpointOrigin(rpcUrl)}`;
}

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    API_HOST: z.string().default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    DATABASE_URL: z.string().url().default("postgresql://lattice:lattice@127.0.0.1:5432/lattice"),
    REDIS_URL: z.string().url().default("redis://127.0.0.1:6379"),
    NATS_URL: z.string().url().default("nats://127.0.0.1:4222"),
    EVENT_STREAM: z.string().default("LATTICE_EVENTS"),
    EVENT_SUBJECT: z.string().default("events.normalized"),
    EVENT_CONSUMER: z.string().default("lattice-worker"),
    METRICS_ENABLED: booleanFromEnv,
    RUNTIME_MODE: z.enum(["REPLAY", "RESEARCH", "PROOF_RUN"]).default("RESEARCH"),
    EXECUTION_ENABLED: disabledByDefault,
    PROOF_RUN_ENABLED: disabledByDefault,
    PROOF_RUN_ALLOWED_PROVIDER_PROFILES: commaSeparated,
    PROOF_RUN_MAX_EVENTS: z.coerce.number().int().min(1).max(10_000).default(100),
    PROOF_RUN_MAX_DURATION_MS: z.coerce.number().int().min(1_000).max(3_600_000).default(60_000),
    BASE_WS_ENABLED: disabledByDefault,
    BASE_WS_URL: z.string().url().default("wss://base-rpc.publicnode.com"),
    BASE_WS_PROVIDER_ID: z.string().min(1).default("publicnode-base-ws"),
    BASE_WS_SECONDARY_ENABLED: disabledByDefault,
    BASE_WS_SECONDARY_URL: z.string().url().default("wss://base.drpc.org"),
    BASE_WS_SECONDARY_PROVIDER_ID: z.string().min(1).default("drpc-base-ws"),
    BASE_WS_STALE_AFTER_MS: z.coerce.number().int().min(3_000).default(15_000),
    BASE_WS_MAX_RECONNECTS: z.coerce.number().int().min(0).max(100).default(10),
    ARC_WS_ENABLED: disabledByDefault,
    ARC_WS_URL: z.string().url().default("wss://rpc.testnet.arc.network"),
    ARC_WS_PROVIDER_ID: z.string().min(1).default("arc-testnet-ws"),
    ARC_WS_SECONDARY_ENABLED: disabledByDefault,
    ARC_WS_SECONDARY_URL: z.string().url().default("wss://rpc.drpc.testnet.arc.network"),
    ARC_WS_SECONDARY_PROVIDER_ID: z.string().min(1).default("drpc-arc-testnet-ws"),
    ROBINHOOD_WS_ENABLED: disabledByDefault,
    ROBINHOOD_WS_URL: z.string().url().default("wss://feed.testnet.chain.robinhood.com"),
    ROBINHOOD_WS_PROVIDER_ID: z.string().min(1).default("robinhood-testnet-ws"),
    ROBINHOOD_WS_SECONDARY_ENABLED: disabledByDefault,
    ROBINHOOD_WS_SECONDARY_URL: z.string().url().optional(),
    ROBINHOOD_WS_SECONDARY_PROVIDER_ID: z.string().min(1).default("robinhood-secondary-ws"),
    BASE_LIQUIDITY_WS_ENABLED: disabledByDefault,
    BASE_LIQUIDITY_POOL_ADDRESSES: commaSeparated,
    SOLANA_WS_ENABLED: disabledByDefault,
    SOLANA_FEED_KIND: z.enum(["JUPITER_V6", "SLOT"]).default("JUPITER_V6"),
    SOLANA_WS_URL: z.string().url().default("wss://api.mainnet.solana.com"),
    SOLANA_RPC_URL: z.string().url().default("https://api.mainnet.solana.com"),
    SOLANA_WS_PROVIDER_ID: z.string().min(1).default("solana-public-mainnet-ws"),
    SOLANA_WS_SECONDARY_ENABLED: disabledByDefault,
    SOLANA_WS_SECONDARY_URL: z.string().url().optional(),
    SOLANA_RPC_SECONDARY_URL: z.string().url().optional(),
    SOLANA_WS_SECONDARY_PROVIDER_ID: z.string().min(1).default("solana-secondary-ws"),
    SOLANA_CHAIN_ID: z.string().min(1).default("mainnet-beta"),
    SOLANA_EXPECTED_GENESIS_HASH: z
      .string()
      .min(1)
      .default("5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d"),
    SOLANA_WS_STALE_AFTER_MS: z.coerce.number().int().min(3_000).default(15_000),
    SOLANA_WS_MAX_RECONNECTS: z.coerce.number().int().min(0).max(100).default(10),
  })
  .superRefine((config, context) => {
    if (config.EXECUTION_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["EXECUTION_ENABLED"],
        message: "Execution is permanently disabled in this MVP",
      });
    }

    if (config.BASE_WS_SECONDARY_ENABLED && !config.BASE_WS_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["BASE_WS_SECONDARY_ENABLED"],
        message: "The Base primary feed must be enabled before its secondary",
      });
    }
    if (config.ARC_WS_ENABLED && !config.PROOF_RUN_ENABLED) {
      context.addIssue({ code: "custom", path: ["ARC_WS_ENABLED"], message: "Arc feed requires PROOF_RUN_ENABLED=true" });
    }
    if (config.ROBINHOOD_WS_ENABLED && !config.PROOF_RUN_ENABLED) {
      context.addIssue({ code: "custom", path: ["ROBINHOOD_WS_ENABLED"], message: "Robinhood feed requires PROOF_RUN_ENABLED=true" });
    }
    if (config.ARC_WS_SECONDARY_ENABLED && !config.ARC_WS_ENABLED) context.addIssue({ code: "custom", path: ["ARC_WS_SECONDARY_ENABLED"], message: "Arc secondary requires ARC_WS_ENABLED=true" });
    if (config.ROBINHOOD_WS_SECONDARY_ENABLED && !config.ROBINHOOD_WS_ENABLED) context.addIssue({ code: "custom", path: ["ROBINHOOD_WS_SECONDARY_ENABLED"], message: "Robinhood secondary requires ROBINHOOD_WS_ENABLED=true" });
    if (config.BASE_LIQUIDITY_WS_ENABLED && !config.BASE_WS_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["BASE_LIQUIDITY_WS_ENABLED"],
        message: "The Base primary feed must be enabled before liquidity feed",
      });
    }
    if (config.BASE_LIQUIDITY_WS_ENABLED && config.BASE_LIQUIDITY_POOL_ADDRESSES.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["BASE_LIQUIDITY_POOL_ADDRESSES"],
        message: "At least one Base pool address is required when liquidity feed is enabled",
      });
    }
    if (
      config.BASE_LIQUIDITY_POOL_ADDRESSES.some((address) => !/^0x[0-9a-fA-F]{40}$/.test(address))
    ) {
      context.addIssue({
        code: "custom",
        path: ["BASE_LIQUIDITY_POOL_ADDRESSES"],
        message: "Base liquidity pool addresses must be 20-byte EVM addresses",
      });
    }
    if (config.SOLANA_WS_SECONDARY_ENABLED && !config.SOLANA_WS_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["SOLANA_WS_SECONDARY_ENABLED"],
        message: "The Solana primary feed must be enabled before its secondary",
      });
    }

    const enabledProfiles: ProviderProfile[] = [];
    if (config.BASE_WS_ENABLED) {
      enabledProfiles.push(evmProviderProfile(config.BASE_WS_PROVIDER_ID, config.BASE_WS_URL));
    }
    if (config.ARC_WS_ENABLED) {
      enabledProfiles.push(evmProviderProfile(config.ARC_WS_PROVIDER_ID, config.ARC_WS_URL));
    }
    if (config.ROBINHOOD_WS_ENABLED) {
      enabledProfiles.push(evmProviderProfile(config.ROBINHOOD_WS_PROVIDER_ID, config.ROBINHOOD_WS_URL));
    }
    if (config.BASE_WS_SECONDARY_ENABLED) {
      enabledProfiles.push(
        evmProviderProfile(config.BASE_WS_SECONDARY_PROVIDER_ID, config.BASE_WS_SECONDARY_URL),
      );
    }
    if (config.SOLANA_WS_ENABLED) {
      enabledProfiles.push(
        solanaProviderProfile(
          config.SOLANA_WS_PROVIDER_ID,
          config.SOLANA_WS_URL,
          config.SOLANA_RPC_URL,
        ),
      );
    }
    if (
      config.SOLANA_WS_SECONDARY_ENABLED &&
      config.SOLANA_WS_SECONDARY_URL &&
      config.SOLANA_RPC_SECONDARY_URL
    ) {
      enabledProfiles.push(
        solanaProviderProfile(
          config.SOLANA_WS_SECONDARY_PROVIDER_ID,
          config.SOLANA_WS_SECONDARY_URL,
          config.SOLANA_RPC_SECONDARY_URL,
        ),
      );
    }
    const enabledProviderIds = enabledProfiles.map((profile) => profile.split("|")[1]!);
    if (new Set(enabledProviderIds).size !== enabledProviderIds.length) {
      context.addIssue({
        code: "custom",
        path: ["PROOF_RUN_ALLOWED_PROVIDER_PROFILES"],
        message: "Enabled provider IDs must be unique across every chain",
      });
    }
    const allowedProfiles = new Set(config.PROOF_RUN_ALLOWED_PROVIDER_PROFILES);

    if (
      config.RUNTIME_MODE === "REPLAY" &&
      (config.PROOF_RUN_ENABLED || enabledProfiles.length > 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["RUNTIME_MODE"],
        message: "REPLAY mode cannot enable proof runs or external feeds",
      });
    }
    if (
      config.RUNTIME_MODE === "REPLAY" &&
      !["127.0.0.1", "localhost", "::1"].includes(config.API_HOST)
    ) {
      context.addIssue({
        code: "custom",
        path: ["API_HOST"],
        message: "REPLAY mode requires a loopback API_HOST",
      });
    }
    if (config.RUNTIME_MODE === "PROOF_RUN" && !config.PROOF_RUN_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["PROOF_RUN_ENABLED"],
        message: "PROOF_RUN mode requires PROOF_RUN_ENABLED=true",
      });
    }
    if (config.PROOF_RUN_ENABLED && config.RUNTIME_MODE !== "PROOF_RUN") {
      context.addIssue({
        code: "custom",
        path: ["RUNTIME_MODE"],
        message: "PROOF_RUN_ENABLED requires RUNTIME_MODE=PROOF_RUN",
      });
    }
    if (enabledProfiles.length > 0 && !config.PROOF_RUN_ENABLED) {
      context.addIssue({
        code: "custom",
        path: ["PROOF_RUN_ENABLED"],
        message: "External chain feeds require PROOF_RUN_ENABLED=true",
      });
    }
    if (config.PROOF_RUN_ENABLED && enabledProfiles.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["PROOF_RUN_ENABLED"],
        message: "A proof run requires at least one enabled provider",
      });
    }
    for (const profile of enabledProfiles) {
      if (!allowedProfiles.has(profile)) {
        context.addIssue({
          code: "custom",
          path: ["PROOF_RUN_ALLOWED_PROVIDER_PROFILES"],
          message: `Enabled provider profile ${profile} is not allowlisted`,
        });
      }
    }
    for (const profile of allowedProfiles) {
      if (!enabledProfiles.includes(profile as ProviderProfile)) {
        context.addIssue({
          code: "custom",
          path: ["PROOF_RUN_ALLOWED_PROVIDER_PROFILES"],
          message: `Allowlisted provider profile ${profile} is not enabled`,
        });
      }
    }

    if (!config.SOLANA_WS_SECONDARY_ENABLED) return;
    if (!config.SOLANA_WS_SECONDARY_URL) {
      context.addIssue({
        code: "custom",
        path: ["SOLANA_WS_SECONDARY_URL"],
        message: "Required when SOLANA_WS_SECONDARY_ENABLED=true",
      });
    }
    if (!config.SOLANA_RPC_SECONDARY_URL) {
      context.addIssue({
        code: "custom",
        path: ["SOLANA_RPC_SECONDARY_URL"],
        message: "Required when SOLANA_WS_SECONDARY_ENABLED=true",
      });
    }
  });

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  return envSchema.parse(environment);
}

export function loadConfigFile(
  filePath: string,
  environment: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const fileEnvironment = existsSync(filePath) ? parseEnv(readFileSync(filePath, "utf8")) : {};
  return loadConfig({ ...fileEnvironment, ...environment });
}

export function loadRootConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  const rootEnvironment = existsSync(rootEnvPath) ? parseEnv(readFileSync(rootEnvPath, "utf8")) : {};
  const localEnvironment = existsSync(localEnvPath) ? parseEnv(readFileSync(localEnvPath, "utf8")) : {};
  return loadConfig({ ...rootEnvironment, ...localEnvironment, ...environment });
}
