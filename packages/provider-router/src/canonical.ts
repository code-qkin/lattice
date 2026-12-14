import type { EventEnvelope } from "@lattice/contracts";

export function canonicalEvmEventId(chainId: string, transactionHash: string, logIndex: number): string {
  if (!chainId || !transactionHash || !Number.isInteger(logIndex) || logIndex < 0) {
    throw new Error("Invalid EVM canonical ID components");
  }
  return `evm:${chainId}:${transactionHash.toLowerCase()}:${logIndex}`;
}

export function canonicalEvmBlockId(chainId: string, blockHash: string): string {
  if (!chainId || !blockHash) throw new Error("Invalid EVM block canonical ID components");
  return `evm:${chainId}:block:${blockHash.toLowerCase()}`;
}

export function canonicalSolanaEventId(
  chainId: string,
  signature: string,
  instructionIndex: number,
): string {
  if (!chainId || !signature || !Number.isInteger(instructionIndex) || instructionIndex < 0) {
    throw new Error("Invalid Solana canonical ID components");
  }
  return `solana:${chainId}:${signature}:${instructionIndex}`;
}

export function canonicalSolanaSlotId(chainId: string, slot: number): string {
  if (!chainId || !Number.isSafeInteger(slot) || slot < 0) {
    throw new Error("Invalid Solana slot canonical ID components");
  }
  return `solana:${chainId}:slot:${slot}`;
}

export function expectedCanonicalEventId(event: EventEnvelope): string | undefined {
  if (!event.txHashOrSignature || event.eventIndex === undefined) return undefined;
  return event.ecosystem === "EVM"
    ? canonicalEvmEventId(event.chainId, event.txHashOrSignature, event.eventIndex)
    : canonicalSolanaEventId(event.chainId, event.txHashOrSignature, event.eventIndex);
}

export function hasCanonicalEventId(event: EventEnvelope): boolean {
  const expected = expectedCanonicalEventId(event);
  return expected === undefined || event.eventId === expected;
}
