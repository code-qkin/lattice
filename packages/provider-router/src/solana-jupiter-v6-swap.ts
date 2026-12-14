import { createHash } from "node:crypto";
import {
  JUPITER_V6_PROGRAM_ID,
  eventEnvelopeSchema,
  normalizedSolanaJupiterV6SwapPayloadSchema,
  type EventEnvelope,
} from "@lattice/contracts";
import { z } from "zod";
import { canonicalSolanaEventId } from "./canonical.js";

const solanaPublicKeySchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
const solanaSignatureSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{80,90}$/);
const integerAmountSchema = z.union([z.bigint(), z.number().int().nonnegative(), z.string()]);
const anchorEventInstructionTag = Buffer.from("e445a52e51cb9a1d", "hex");
const swapEventDiscriminator = createHash("sha256")
  .update("event:SwapEvent")
  .digest()
  .subarray(0, 8);
const base58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const base64Schema = z.string().min(1).refine(
  (value) => /^[A-Za-z0-9+/]+={0,2}$/.test(value) && Buffer.from(value, "base64").toString("base64") === value,
  "Expected canonical base64 instruction data",
);

const decodedJupiterV6SwapEventSchema = z
  .object({
    programId: z.literal(JUPITER_V6_PROGRAM_ID),
    signature: solanaSignatureSchema,
    slot: z.number().int().nonnegative().safe(),
    eventIndex: z.number().int().nonnegative(),
    instructionIndex: z.number().int().nonnegative(),
    chainTimestamp: z.iso.datetime().optional(),
    event: z
      .object({
        amm: solanaPublicKeySchema,
        inputMint: solanaPublicKeySchema,
        inputAmount: integerAmountSchema,
        outputMint: solanaPublicKeySchema,
        outputAmount: integerAmountSchema,
      })
      .strict(),
  })
  .strict();

const jupiterV6SwapTransactionFrameSchema = z
  .object({
    signature: solanaSignatureSchema,
    slot: z.number().int().nonnegative().safe(),
    err: z.null(),
    blockTime: z.number().int().nonnegative().safe().optional(),
    innerInstructions: z.array(
      z
        .object({
          programId: solanaPublicKeySchema,
          instructionIndex: z.number().int().nonnegative(),
          data: base64Schema,
        })
        .strict(),
    ),
  })
  .strict();

export interface HeliusTransactionSubscriptionState {
  subscriptionId?: number;
}

export function heliusJupiterV6TransactionSubscribeRequest() {
  return {
    jsonrpc: "2.0",
    id: 420,
    method: "transactionSubscribe",
    params: [
      { vote: false, failed: false, accountInclude: [JUPITER_V6_PROGRAM_ID] },
      {
        commitment: "confirmed",
        encoding: "jsonParsed",
        transactionDetails: "full",
        showRewards: false,
        maxSupportedTransactionVersion: 0,
      },
    ],
  } as const;
}

export function normalizeHeliusJupiterV6TransactionMessage(
  input: unknown,
  options: {
    chainId: string;
    providerId: string;
    receivedAt: string;
    state: HeliusTransactionSubscriptionState;
  },
): EventEnvelope[] | undefined {
  const message = requireRecord(input, "Helius WebSocket message");
  if (message.id === 420) {
    if (message.error !== undefined) throw new Error("Provider rejected transaction subscription");
    if (!isNonNegativeSafeInteger(message.result)) {
      throw new Error("Provider returned invalid transaction subscription ID");
    }
    options.state.subscriptionId = message.result;
    return undefined;
  }
  if (message.method !== "transactionNotification") return undefined;

  const params = requireRecord(message.params, "transaction notification params");
  if (
    options.state.subscriptionId !== undefined &&
    params.subscription !== options.state.subscriptionId
  ) {
    throw new Error("Received a transaction for an unknown subscription");
  }
  const result = requireRecord(params.result, "transaction notification result");
  const transaction = requireRecord(result.transaction, "transaction body");
  const meta = requireRecord(transaction.meta, "transaction metadata");
  if (meta.err !== null) throw new Error("Refusing to normalize a failed Solana transaction");
  const wireTransaction = requireRecord(transaction.transaction, "wire transaction");
  const wireMessage = requireRecord(wireTransaction.message, "transaction message");
  const accountKeys = requireArray(wireMessage.accountKeys, "account keys").map(readAccountKey);
  const innerInstructions = requireArray(meta.innerInstructions, "inner instructions").flatMap(
    (group) => {
      const instructionGroup = requireRecord(group, "inner instruction group");
      const instructionIndex = requireNonNegativeInteger(instructionGroup.index, "instruction index");
      return requireArray(instructionGroup.instructions, "inner instruction list").flatMap(
        (item) => {
          const instruction = requireRecord(item, "inner instruction");
          const programId = readProgramId(instruction, accountKeys);
          if (programId !== JUPITER_V6_PROGRAM_ID) return [];
          if (typeof instruction.data !== "string") {
            throw new Error("Expected Jupiter inner instruction data");
          }
          const decoded = decodeBase58(instruction.data);
          if (!Buffer.from(decoded).subarray(0, 8).equals(anchorEventInstructionTag)) return [];
          return [{ programId, instructionIndex, data: Buffer.from(decoded).toString("base64") }];
        },
      );
    },
  );

  return normalizeJupiterV6SwapTransaction(
    {
      signature: requireString(result.signature, "transaction signature"),
      slot: requireNonNegativeInteger(result.slot, "transaction slot"),
      err: null,
      innerInstructions,
    },
    options,
  );
}

export interface DecodedJupiterV6SwapEvent {
  amm: string;
  inputMint: string;
  inputAmount: bigint;
  outputMint: string;
  outputAmount: bigint;
}

export function decodeJupiterV6SwapEventInstruction(
  instructionData: Uint8Array,
): DecodedJupiterV6SwapEvent {
  const data = Buffer.from(instructionData);
  if (data.length !== 128) throw new Error("Expected a complete 128-byte Jupiter SwapEvent CPI");
  if (!data.subarray(0, 8).equals(anchorEventInstructionTag)) {
    throw new Error("Invalid Anchor event CPI discriminator");
  }
  if (!data.subarray(8, 16).equals(swapEventDiscriminator)) {
    throw new Error("Invalid Jupiter SwapEvent discriminator");
  }

  return {
    amm: encodeBase58(data.subarray(16, 48)),
    inputMint: encodeBase58(data.subarray(48, 80)),
    inputAmount: data.readBigUInt64LE(80),
    outputMint: encodeBase58(data.subarray(88, 120)),
    outputAmount: data.readBigUInt64LE(120),
  };
}

export function normalizeJupiterV6SwapTransaction(
  input: unknown,
  options: { chainId: string; providerId: string; receivedAt: string },
): EventEnvelope[] {
  const transaction = jupiterV6SwapTransactionFrameSchema.parse(input);
  const chainTimestamp = transaction.blockTime !== undefined
    ? new Date(transaction.blockTime * 1_000).toISOString()
    : undefined;
  const events = transaction.innerInstructions.flatMap((instruction, eventIndex) => {
    if (instruction.programId !== JUPITER_V6_PROGRAM_ID) return [];
    const event = decodeJupiterV6SwapEventInstruction(Buffer.from(instruction.data, "base64"));
    return [
      normalizeJupiterV6SwapEvent(
        {
          programId: instruction.programId,
          signature: transaction.signature,
          slot: transaction.slot,
          eventIndex,
          instructionIndex: instruction.instructionIndex,
          ...(chainTimestamp ? { chainTimestamp } : {}),
          event,
        },
        options,
      ),
    ];
  });
  if (events.length === 0) throw new Error("Jupiter swap transaction contained no SwapEvent CPI");
  return events;
}

export function normalizeJupiterV6SwapEvent(
  input: unknown,
  options: { chainId: string; providerId: string; receivedAt: string },
): EventEnvelope {
  const decoded = decodedJupiterV6SwapEventSchema.parse(input);
  const payload = normalizedSolanaJupiterV6SwapPayloadSchema.parse({
    schemaVersion: 1,
    protocolFamily: "JUPITER_V6",
    programId: decoded.programId,
    instructionIndex: decoded.instructionIndex,
    amm: decoded.event.amm,
    inputMint: decoded.event.inputMint,
    inputAmount: String(decoded.event.inputAmount),
    outputMint: decoded.event.outputMint,
    outputAmount: String(decoded.event.outputAmount),
  });

  return eventEnvelopeSchema.parse({
    eventId: canonicalSolanaEventId(options.chainId, decoded.signature, decoded.eventIndex),
    chainId: options.chainId,
    ecosystem: "SOLANA",
    eventType: "SWAP",
    source: options.providerId,
    receivedAt: options.receivedAt,
    ...(decoded.chainTimestamp ? { chainTimestamp: decoded.chainTimestamp } : {}),
    blockNumberOrSlot: String(decoded.slot),
    txHashOrSignature: decoded.signature,
    eventIndex: decoded.eventIndex,
    payload,
    version: 1,
  });
}

function encodeBase58(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let encoded = "";
  while (value > 0n) {
    const remainder = Number(value % 58n);
    encoded = base58Alphabet[remainder] + encoded;
    value /= 58n;
  }
  let leadingZeroes = 0;
  while (leadingZeroes < bytes.length && bytes[leadingZeroes] === 0) leadingZeroes += 1;
  return "1".repeat(leadingZeroes) + encoded;
}

function decodeBase58(value: string): Uint8Array {
  if (!/^[1-9A-HJ-NP-Za-km-z]+$/.test(value)) throw new Error("Expected base58 instruction data");
  let decoded = 0n;
  for (const character of value) {
    decoded = decoded * 58n + BigInt(base58Alphabet.indexOf(character));
  }
  let hex = decoded.toString(16);
  if (hex.length % 2 !== 0) hex = `0${hex}`;
  const body = decoded === 0n ? Buffer.alloc(0) : Buffer.from(hex, "hex");
  let leadingZeroes = 0;
  while (value[leadingZeroes] === "1") leadingZeroes += 1;
  return Buffer.concat([Buffer.alloc(leadingZeroes), body]);
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Expected ${label}`);
  }
  return value as Record<string, unknown>;
}

function requireArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Expected ${label}`);
  return value;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`Expected ${label}`);
  return value;
}

function requireNonNegativeInteger(value: unknown, label: string): number {
  if (!isNonNegativeSafeInteger(value)) throw new Error(`Expected non-negative ${label}`);
  return value;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readAccountKey(value: unknown): string {
  if (typeof value === "string") return value;
  const account = requireRecord(value, "account key");
  return requireString(account.pubkey, "account public key");
}

function readProgramId(instruction: Record<string, unknown>, accountKeys: string[]): string {
  if (typeof instruction.programId === "string") return instruction.programId;
  const index = requireNonNegativeInteger(instruction.programIdIndex, "program ID index");
  const programId = accountKeys[index];
  if (!programId) throw new Error("Program ID index is outside the account key list");
  return programId;
}
