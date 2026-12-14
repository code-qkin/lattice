import {
  eventEnvelopeSchema,
  normalizedEvmPoolCreatedPayloadSchema,
  type EventEnvelope,
} from "@lattice/contracts";
import { canonicalEvmEventId } from "./canonical.js";
import {
  decodeAbiAddress,
  decodeIndexedAddress,
  decodeSigned,
  decodeUnsigned,
  normalizeEvmAddress,
  parseJsonRpcQuantity,
  requireFixedHex,
  requireHex,
  requireRecord,
  requireStringArray,
  splitAbiWords,
} from "./evm-abi.js";

export const UNISWAP_V3_POOL_CREATED_TOPIC =
  "0x783cca1c0412dd0d695e784568c96da2e9c22ff989357a2e8b1d9b2b4e6b7118";

export interface EvmPoolDecoderContext {
  chainId: string;
  providerId: string;
  receivedAt: string;
  factoryAddresses: readonly string[];
  providerLatencyMs?: number;
}

export function evmUniswapV3PoolCreatedRequest(factoryAddresses: readonly string[]) {
  if (factoryAddresses.length === 0) throw new Error("At least one factory address is required");
  const addresses = factoryAddresses.map(normalizeEvmAddress);
  return {
    jsonrpc: "2.0",
    id: 3,
    method: "eth_subscribe",
    params: [
      "logs",
      {
        address: addresses.length === 1 ? addresses[0] : addresses,
        topics: [UNISWAP_V3_POOL_CREATED_TOPIC],
      },
    ],
  } as const;
}

export function normalizeUniswapV3PoolCreatedLog(
  input: unknown,
  context: EvmPoolDecoderContext,
): EventEnvelope | null {
  const log = requireRecord(input, "log");
  const topics = requireStringArray(log.topics, "topics");
  if (topics[0]?.toLowerCase() !== UNISWAP_V3_POOL_CREATED_TOPIC) return null;

  const factoryAddress = requireFixedHex(log, "address", 20).toLowerCase();
  const allowedFactories = new Set(context.factoryAddresses.map(normalizeEvmAddress));
  if (!allowedFactories.has(factoryAddress)) return null;
  if (topics.length !== 4) throw new Error("Expected four Uniswap V3 PoolCreated topics");

  const data = requireHex(log, "data");
  const words = splitAbiWords(data);
  if (words.length !== 2) throw new Error("Expected two Uniswap V3 PoolCreated data words");

  const token0 = decodeIndexedAddress(topics[1]!);
  const token1 = decodeIndexedAddress(topics[2]!);
  if (BigInt(token0) >= BigInt(token1)) throw new Error("Pool tokens are not canonically sorted");

  const transactionHash = requireFixedHex(log, "transactionHash", 32).toLowerCase();
  const logIndex = parseJsonRpcQuantity(log.logIndex, "logIndex");
  const blockNumber = parseJsonRpcQuantity(log.blockNumber, "blockNumber");
  const payload = normalizedEvmPoolCreatedPayloadSchema.parse({
    schemaVersion: 1,
    protocolFamily: "UNISWAP_V3",
    factoryAddress,
    poolAddress: decodeAbiAddress(words[1]!),
    token0,
    token1,
    feeTier: Number(decodeUnsigned(topics[3]!.slice(2), 24)),
    tickSpacing: Number(decodeSigned(words[0]!, 24)),
  });

  return eventEnvelopeSchema.parse({
    eventId: canonicalEvmEventId(context.chainId, transactionHash, logIndex),
    chainId: context.chainId,
    ecosystem: "EVM",
    eventType: "POOL_CREATED",
    source: context.providerId,
    receivedAt: context.receivedAt,
    blockNumberOrSlot: blockNumber.toString(),
    txHashOrSignature: transactionHash,
    eventIndex: logIndex,
    ...(context.providerLatencyMs === undefined
      ? {}
      : { providerLatencyMs: context.providerLatencyMs }),
    payload,
    version: 1,
  });
}
