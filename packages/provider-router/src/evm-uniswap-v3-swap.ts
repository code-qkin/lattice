import {
  eventEnvelopeSchema,
  normalizedEvmSwapPayloadSchema,
  type EventEnvelope,
} from "@lattice/contracts";
import { canonicalEvmEventId } from "./canonical.js";
import {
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

export const UNISWAP_V3_SWAP_TOPIC =
  "0xc42079f94a6350d7e6235f29174979f2cc44fcbc9c8052b21b0bd8b319a2649";

export interface EvmSwapDecoderContext {
  chainId: string;
  providerId: string;
  receivedAt: string;
  providerLatencyMs?: number;
}

export interface EvmSwapSubscriptionState {
  chainValidated: boolean;
  subscriptionId?: string;
}

export function evmUniswapV3SwapRequests(poolAddresses: readonly string[] = []) {
  const addresses = poolAddresses.map((address) => normalizeEvmAddress(address));
  return [
    { jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] },
    {
      jsonrpc: "2.0",
      id: 2,
      method: "eth_subscribe",
      params: [
        "logs",
        {
          topics: [UNISWAP_V3_SWAP_TOPIC],
          ...(addresses.length === 0
            ? {}
            : { address: addresses.length === 1 ? addresses[0] : addresses }),
        },
      ],
    },
  ] as const;
}

export function normalizeUniswapV3SwapRpcMessage(
  input: unknown,
  options: EvmSwapDecoderContext & {
    expectedHexChainId: string;
    state: EvmSwapSubscriptionState;
  },
): EventEnvelope | null | undefined {
  const message = requireRecord(input, "JSON-RPC message");
  if (message.id === 1) {
    if (
      typeof message.result !== "string" ||
      message.result.toLowerCase() !== options.expectedHexChainId.toLowerCase()
    ) {
      throw new Error(`Provider returned unexpected chain ID ${String(message.result)}`);
    }
    options.state.chainValidated = true;
    return undefined;
  }
  if (message.id === 2) {
    if (message.error !== undefined) throw new Error("Provider rejected swap log subscription");
    if (typeof message.result !== "string" || message.result.length === 0) {
      throw new Error("Provider returned invalid swap subscription ID");
    }
    options.state.subscriptionId = message.result;
    return undefined;
  }
  if (message.method !== "eth_subscription") return undefined;
  if (!options.state.chainValidated) throw new Error("Provider chain ID has not been validated");
  if (!options.state.subscriptionId) throw new Error("Swap subscription has not been acknowledged");

  const params = requireRecord(message.params, "subscription params");
  if (params.subscription !== options.state.subscriptionId) {
    throw new Error("Received a swap for an unknown subscription");
  }
  return normalizeUniswapV3SwapLog(params.result, options);
}

/**
 * Converts a Uniswap V3-compatible Swap log into the platform's canonical event.
 * Returns null for unrelated logs so one subscription can safely carry mixed topics.
 */
export function normalizeUniswapV3SwapLog(
  input: unknown,
  context: EvmSwapDecoderContext,
): EventEnvelope | null {
  const log = requireRecord(input, "log");
  const topics = requireStringArray(log.topics, "topics");
  if (topics[0]?.toLowerCase() !== UNISWAP_V3_SWAP_TOPIC) return null;
  if (topics.length !== 3) throw new Error("Expected three Uniswap V3 Swap topics");

  const data = requireHex(log, "data");
  const words = splitAbiWords(data);
  if (words.length !== 5) throw new Error("Expected five Uniswap V3 Swap data words");

  const transactionHash = requireFixedHex(log, "transactionHash", 32).toLowerCase();
  const logIndex = parseJsonRpcQuantity(log.logIndex, "logIndex");
  const blockNumber = parseJsonRpcQuantity(log.blockNumber, "blockNumber");

  const payload = normalizedEvmSwapPayloadSchema.parse({
    schemaVersion: 1,
    protocolFamily: "UNISWAP_V3",
    poolAddress: requireFixedHex(log, "address", 20).toLowerCase(),
    sender: decodeIndexedAddress(topics[1]!),
    recipient: decodeIndexedAddress(topics[2]!),
    amount0Delta: decodeSigned(words[0]!, 256).toString(),
    amount1Delta: decodeSigned(words[1]!, 256).toString(),
    sqrtPriceX96: decodeUnsigned(words[2]!, 160).toString(),
    liquidity: decodeUnsigned(words[3]!, 128).toString(),
    tick: Number(decodeSigned(words[4]!, 24)),
  });

  return eventEnvelopeSchema.parse({
    eventId: canonicalEvmEventId(context.chainId, transactionHash, logIndex),
    chainId: context.chainId,
    ecosystem: "EVM",
    eventType: "SWAP",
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
