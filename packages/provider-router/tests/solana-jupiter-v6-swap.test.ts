import { supportedReplayEventEnvelopeSchema } from "@lattice/contracts";
import { describe, expect, it } from "vitest";
import {
  heliusJupiterV6TransactionSubscribeRequest,
  decodeJupiterV6SwapEventInstruction,
  normalizeHeliusJupiterV6TransactionMessage,
  normalizeJupiterV6SwapEvent,
  normalizeJupiterV6SwapTransaction,
} from "../src/index.js";
import {
  jupiterV6SwapEventCpiBase64,
  jupiterV6SwapEventCpiBase58,
  jupiterV6SwapFixture,
  jupiterV6SwapTransactionFixture,
} from "./fixtures/jupiter-v6-swap.js";

const options = {
  chainId: "mainnet-beta",
  providerId: "replay-jupiter-v6",
  receivedAt: "2026-09-09T12:00:00.050Z",
};

describe("Jupiter v6 swap normalization", () => {
  it("normalizes exact token amounts into a canonical Solana swap", () => {
    const event = normalizeJupiterV6SwapEvent(jupiterV6SwapFixture, options);
    expect(supportedReplayEventEnvelopeSchema.parse(event)).toMatchObject({
      eventId: `solana:mainnet-beta:${jupiterV6SwapFixture.signature}:2`,
      ecosystem: "SOLANA",
      eventType: "SWAP",
      blockNumberOrSlot: "323920368",
      eventIndex: 2,
      payload: {
        protocolFamily: "JUPITER_V6",
        instructionIndex: 4,
        inputAmount: "50000000",
        outputAmount: "29666093455",
      },
    });
  });

  it("rejects the wrong program and amounts outside u64", () => {
    expect(() =>
      normalizeJupiterV6SwapEvent(
        { ...jupiterV6SwapFixture, programId: jupiterV6SwapFixture.event.amm },
        options,
      ),
    ).toThrow();
    expect(() =>
      normalizeJupiterV6SwapEvent(
        {
          ...jupiterV6SwapFixture,
          event: { ...jupiterV6SwapFixture.event, inputAmount: 18_446_744_073_709_551_616n },
        },
        options,
      ),
    ).toThrow("Value exceeds u64");
  });

  it("extracts a SwapEvent CPI from a successful transaction frame", () => {
    expect(
      decodeJupiterV6SwapEventInstruction(Buffer.from(jupiterV6SwapEventCpiBase64, "base64")),
    ).toEqual(jupiterV6SwapFixture.event);

    expect(normalizeJupiterV6SwapTransaction(jupiterV6SwapTransactionFixture, options)).toMatchObject([
      {
        eventIndex: 1,
        chainTimestamp: "2025-09-09T12:00:00.000Z",
        payload: {
          instructionIndex: 4,
          inputAmount: "50000000",
          outputAmount: "29666093455",
        },
      },
    ]);
  });

  it("fails closed for failed, truncated, or discriminator-mismatched data", () => {
    expect(() =>
      normalizeJupiterV6SwapTransaction(
        { ...jupiterV6SwapTransactionFixture, err: { InstructionError: [4, "Custom"] } },
        options,
      ),
    ).toThrow();
    expect(() => decodeJupiterV6SwapEventInstruction(Buffer.alloc(127))).toThrow("128-byte");
    expect(() => decodeJupiterV6SwapEventInstruction(Buffer.alloc(128))).toThrow(
      "event CPI discriminator",
    );
  });

  it("subscribes to successful Jupiter transactions and normalizes Helius notifications", () => {
    expect(heliusJupiterV6TransactionSubscribeRequest()).toMatchObject({
      method: "transactionSubscribe",
      params: [
        { vote: false, failed: false, accountInclude: [jupiterV6SwapFixture.programId] },
        { commitment: "confirmed", encoding: "jsonParsed", transactionDetails: "full" },
      ],
    });
    const state = {};
    expect(
      normalizeHeliusJupiterV6TransactionMessage(
        { jsonrpc: "2.0", id: 420, result: 77 },
        { ...options, state },
      ),
    ).toBeUndefined();

    const events = normalizeHeliusJupiterV6TransactionMessage(
      {
        jsonrpc: "2.0",
        method: "transactionNotification",
        params: {
          subscription: 77,
          result: {
            signature: jupiterV6SwapFixture.signature,
            slot: jupiterV6SwapFixture.slot,
            transaction: {
              transaction: {
                message: { accountKeys: [{ pubkey: jupiterV6SwapFixture.programId }] },
              },
              meta: {
                err: null,
                innerInstructions: [
                  {
                    index: 4,
                    instructions: [{ programIdIndex: 0, data: jupiterV6SwapEventCpiBase58 }],
                  },
                ],
              },
            },
          },
        },
      },
      { ...options, state },
    );

    expect(events).toMatchObject([
      {
        ecosystem: "SOLANA",
        eventType: "SWAP",
        payload: { protocolFamily: "JUPITER_V6", inputAmount: "50000000" },
      },
    ]);
  });
});
