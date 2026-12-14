import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadConfig, loadConfigFile } from "../src/index.js";

const fixtureEnvPath = fileURLToPath(new URL("./fixtures/runtime.env", import.meta.url));

describe("Solana secondary provider configuration", () => {
  it("does not require secondary URLs while the feed is disabled", () => {
    expect(loadConfig({ SOLANA_WS_SECONDARY_ENABLED: "false" })).toMatchObject({
      SOLANA_WS_SECONDARY_ENABLED: false,
    });
  });

  it("rejects an enabled secondary without both endpoint URLs", () => {
    expect(() =>
      loadConfig({
        RUNTIME_MODE: "PROOF_RUN",
        PROOF_RUN_ENABLED: "true",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES:
          "SOLANA|solana-public-mainnet-ws|wss://api.mainnet.solana.com|https://api.mainnet.solana.com",
        SOLANA_WS_ENABLED: "true",
        SOLANA_WS_SECONDARY_ENABLED: "true",
      }),
    ).toThrow(/SOLANA_WS_SECONDARY_URL/);
  });

  it("accepts an independently configured secondary", () => {
    expect(
      loadConfig({
        RUNTIME_MODE: "PROOF_RUN",
        PROOF_RUN_ENABLED: "true",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES:
          "SOLANA|solana-public-mainnet-ws|wss://api.mainnet.solana.com|https://api.mainnet.solana.com,SOLANA|solana-secondary-ws|wss://provider.example|https://provider.example",
        SOLANA_WS_ENABLED: "true",
        SOLANA_WS_SECONDARY_ENABLED: "true",
        SOLANA_WS_SECONDARY_URL: "wss://provider.example/solana",
        SOLANA_RPC_SECONDARY_URL: "https://provider.example/solana",
      }),
    ).toMatchObject({
      SOLANA_WS_SECONDARY_ENABLED: true,
      SOLANA_WS_SECONDARY_URL: "wss://provider.example/solana",
      SOLANA_RPC_SECONDARY_URL: "https://provider.example/solana",
    });
  });
});

describe("MVP safety configuration", () => {
  it("requires proof-run mode before enabling Arc or Robinhood feeds", () => {
    expect(() => loadConfig({ ARC_WS_ENABLED: "true" })).toThrow(/ARC_WS_ENABLED/);
    expect(() => loadConfig({ ROBINHOOD_WS_ENABLED: "true" })).toThrow(/ROBINHOOD_WS_ENABLED/);
  });
  it("loads a shared env file while allowing explicit runtime overrides", () => {
    expect(loadConfigFile(fixtureEnvPath, { RUNTIME_MODE: "RESEARCH" })).toMatchObject({
      RUNTIME_MODE: "RESEARCH",
      API_HOST: "127.0.0.1",
      EXECUTION_ENABLED: false,
    });
  });

  it("defaults to research mode with execution and feeds disabled", () => {
    expect(loadConfig()).toMatchObject({
      RUNTIME_MODE: "RESEARCH",
      EXECUTION_ENABLED: false,
      PROOF_RUN_ENABLED: false,
      BASE_WS_ENABLED: false,
      SOLANA_WS_ENABLED: false,
      BASE_LIQUIDITY_WS_ENABLED: false,
      BASE_LIQUIDITY_POOL_ADDRESSES: [],
    });
  });

  it("rejects liquidity ingestion unless Base WS is enabled", () => {
    expect(() =>
      loadConfig({
        BASE_LIQUIDITY_WS_ENABLED: "true",
        BASE_LIQUIDITY_POOL_ADDRESSES: "0x1111111111111111111111111111111111111111",
      }),
    ).toThrow(/primary feed/);
  });

  it("rejects enabled liquidity ingestion without a pool allowlist", () => {
    expect(() =>
      loadConfig({ BASE_WS_ENABLED: "true", BASE_LIQUIDITY_WS_ENABLED: "true" }),
    ).toThrow(/pool address/);
  });

  it("rejects malformed liquidity pool addresses", () => {
    expect(() => loadConfig({ BASE_LIQUIDITY_POOL_ADDRESSES: "not-an-address" })).toThrow(
      /20-byte EVM/,
    );
  });

  it("rejects an external feed without an explicit proof run", () => {
    expect(() => loadConfig({ BASE_WS_ENABLED: "true" })).toThrow(/PROOF_RUN_ENABLED/);
  });

  it("requires every enabled provider to be explicitly allowlisted", () => {
    expect(() =>
      loadConfig({
        RUNTIME_MODE: "PROOF_RUN",
        PROOF_RUN_ENABLED: "true",
        BASE_WS_ENABLED: "true",
        BASE_WS_SECONDARY_ENABLED: "true",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES: "EVM|publicnode-base-ws|wss://base-rpc.publicnode.com",
      }),
    ).toThrow(/drpc-base-ws/);
  });

  it("rejects execution even when explicitly requested", () => {
    expect(() => loadConfig({ EXECUTION_ENABLED: "true" })).toThrow(/EXECUTION_ENABLED/);
  });

  it("accepts a bounded, allowlisted Base proof run", () => {
    expect(
      loadConfig({
        RUNTIME_MODE: "PROOF_RUN",
        PROOF_RUN_ENABLED: "true",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES: "EVM|publicnode-base-ws|wss://base-rpc.publicnode.com",
        BASE_WS_ENABLED: "true",
        PROOF_RUN_MAX_EVENTS: "3",
        PROOF_RUN_MAX_DURATION_MS: "5000",
      }),
    ).toMatchObject({
      PROOF_RUN_ENABLED: true,
      PROOF_RUN_ALLOWED_PROVIDER_PROFILES: ["EVM|publicnode-base-ws|wss://base-rpc.publicnode.com"],
      PROOF_RUN_MAX_EVENTS: 3,
      PROOF_RUN_MAX_DURATION_MS: 5000,
    });
  });

  it("keeps REPLAY mode completely offline", () => {
    expect(() =>
      loadConfig({
        RUNTIME_MODE: "REPLAY",
        PROOF_RUN_ENABLED: "true",
        BASE_WS_ENABLED: "true",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES: "EVM|publicnode-base-ws|wss://base-rpc.publicnode.com",
      }),
    ).toThrow(/REPLAY mode cannot enable/);
  });

  it("binds approval to the configured endpoint origin", () => {
    expect(() =>
      loadConfig({
        RUNTIME_MODE: "PROOF_RUN",
        PROOF_RUN_ENABLED: "true",
        BASE_WS_ENABLED: "true",
        BASE_WS_URL: "wss://different.example/private-key",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES: "EVM|publicnode-base-ws|wss://base-rpc.publicnode.com",
      }),
    ).toThrow(/different\.example/);
  });

  it("rejects duplicate provider IDs across chains", () => {
    expect(() =>
      loadConfig({
        RUNTIME_MODE: "PROOF_RUN",
        PROOF_RUN_ENABLED: "true",
        BASE_WS_ENABLED: "true",
        BASE_WS_PROVIDER_ID: "duplicate",
        SOLANA_WS_ENABLED: "true",
        SOLANA_WS_PROVIDER_ID: "duplicate",
        PROOF_RUN_ALLOWED_PROVIDER_PROFILES:
          "EVM|duplicate|wss://base-rpc.publicnode.com,SOLANA|duplicate|wss://api.mainnet.solana.com|https://api.mainnet.solana.com",
      }),
    ).toThrow(/unique across every chain/);
  });
});
