import { describe, expect, it } from "vitest";
import {
  canonicalEvmBlockId,
  canonicalEvmEventId,
  canonicalSolanaEventId,
  canonicalSolanaSlotId,
} from "../src/index.js";

describe("canonical event IDs", () => {
  it("normalizes EVM transaction hashes", () => {
    expect(canonicalEvmEventId("8453", "0xAbCd", 7)).toBe("evm:8453:0xabcd:7");
  });

  it("preserves case-sensitive Solana signatures", () => {
    expect(canonicalSolanaEventId("mainnet-beta", "AbC123", 2)).toBe(
      "solana:mainnet-beta:AbC123:2",
    );
  });

  it("normalizes EVM block hashes", () => {
    expect(canonicalEvmBlockId("8453", "0xABCD")).toBe("evm:8453:block:0xabcd");
  });

  it("creates canonical Solana slot IDs", () => {
    expect(canonicalSolanaSlotId("mainnet-beta", 445_299_956)).toBe(
      "solana:mainnet-beta:slot:445299956",
    );
  });
});
