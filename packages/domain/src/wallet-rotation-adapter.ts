import {
  eventEnvelopeSchema,
  normalizedEvmSwapPayloadSchema,
  normalizedSolanaJupiterV6SwapPayloadSchema,
  type EventEnvelope,
} from "@lattice/contracts";
import type { WalletRotationTrade } from "./wallet-rotations.js";

export function eventToWalletRotationTrade(eventInput: EventEnvelope): WalletRotationTrade | null {
  const event = eventEnvelopeSchema.parse(eventInput);
  if (event.eventType !== "SWAP") return null;
  const observedAt = event.chainTimestamp ?? event.receivedAt;
  if (event.ecosystem === "SOLANA") {
    const payload = normalizedSolanaJupiterV6SwapPayloadSchema.parse(event.payload);
    if (!payload.trader) return null;
    return { wallet: payload.trader, soldToken: payload.inputMint, boughtToken: payload.outputMint, observedAt, eventId: event.eventId, ...(event.txHashOrSignature ? { transactionHash: event.txHashOrSignature } : {}), ecosystem: event.ecosystem, chainId: event.chainId, venue: payload.protocolFamily };
  }
  const payload = normalizedEvmSwapPayloadSchema.parse(event.payload);
  if (!payload.token0 || !payload.token1) return null;
  const delta0 = BigInt(payload.amount0Delta);
  const delta1 = BigInt(payload.amount1Delta);
  if (delta0 === 0n || delta1 === 0n || (delta0 > 0n) === (delta1 > 0n)) return null;
  const soldToken = delta0 > 0n ? payload.token0 : payload.token1;
  const boughtToken = delta0 > 0n ? payload.token1 : payload.token0;
  return { wallet: payload.sender, soldToken, boughtToken, observedAt, eventId: event.eventId, ...(event.txHashOrSignature ? { transactionHash: event.txHashOrSignature } : {}), ecosystem: event.ecosystem, chainId: event.chainId, venue: payload.protocolFamily };
}
