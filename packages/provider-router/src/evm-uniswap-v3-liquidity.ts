import {
  eventEnvelopeSchema,
  normalizedEvmLiquidityPayloadSchema,
  type EventEnvelope,
} from "@lattice/contracts";
import { canonicalEvmEventId } from "./canonical.js";
import {
  decodeIndexedAddress,
  decodeSigned,
  decodeUnsigned,
  parseJsonRpcQuantity,
  requireFixedHex,
  requireHex,
  requireRecord,
  requireStringArray,
  splitAbiWords,
} from "./evm-abi.js";

export function evmUniswapV3LiquidityRequests(poolAddresses: readonly string[] = []) {
  const addresses = poolAddresses.map((address) =>
    requireFixedHex({ address }, "address", 20).toLowerCase(),
  );
  return [
    { jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] },
    {
      jsonrpc: "2.0",
      id: 2,
      method: "eth_subscribe",
      params: [
        "logs",
        {
          topics: [[UNISWAP_V3_MINT_TOPIC, UNISWAP_V3_BURN_TOPIC]],
          ...(addresses.length === 0
            ? {}
            : { address: addresses.length === 1 ? addresses[0] : addresses }),
        },
      ],
    },
  ] as const;
}

export const UNISWAP_V3_MINT_TOPIC =
  "0x7a53080ba414158be7ec69b987b5fb7d07dee101fe85488f0853ae16239d0bde";
export const UNISWAP_V3_BURN_TOPIC =
  "0x0c396cd989a39f4459b5fa1aed6a9a8dcdbc45908acfd67e028cd568da98982c";

export interface EvmLiquidityDecoderContext {
  chainId: string;
  providerId: string;
  receivedAt: string;
  providerLatencyMs?: number;
}

export interface EvmLiquiditySubscriptionState {
  chainValidated: boolean;
  subscriptionId?: string;
}

export function normalizeUniswapV3LiquidityRpcMessage(
  input: unknown,
  options: EvmLiquidityDecoderContext & {
    expectedHexChainId: string;
    state: EvmLiquiditySubscriptionState;
  },
): EventEnvelope | null | undefined {
  const message = requireRecord(input, "JSON-RPC message");
  if (message.id === 1) {
    if (
      typeof message.result !== "string" ||
      message.result.toLowerCase() !== options.expectedHexChainId.toLowerCase()
    )
      throw new Error(`Provider returned unexpected chain ID ${String(message.result)}`);
    options.state.chainValidated = true;
    return undefined;
  }
  if (message.id === 2) {
    if (message.error !== undefined)
      throw new Error("Provider rejected liquidity log subscription");
    if (typeof message.result !== "string" || message.result.length === 0)
      throw new Error("Provider returned invalid liquidity subscription ID");
    options.state.subscriptionId = message.result;
    return undefined;
  }
  if (message.method !== "eth_subscription") return undefined;
  if (!options.state.chainValidated) throw new Error("Provider chain ID has not been validated");
  if (!options.state.subscriptionId)
    throw new Error("Liquidity subscription has not been acknowledged");
  const params = requireRecord(message.params, "subscription params");
  if (params.subscription !== options.state.subscriptionId)
    throw new Error("Received liquidity log for an unknown subscription");
  return normalizeUniswapV3LiquidityLog(params.result, options);
}

export function normalizeUniswapV3LiquidityLog(
  input: unknown,
  context: EvmLiquidityDecoderContext,
): EventEnvelope | null {
  const log = requireRecord(input, "log");
  const topics = requireStringArray(log.topics, "topics");
  const topic = topics[0]?.toLowerCase();
  const isMint = topic === UNISWAP_V3_MINT_TOPIC;
  const isBurn = topic === UNISWAP_V3_BURN_TOPIC;
  if (!isMint && !isBurn) return null;
  if (topics.length !== (isMint ? 5 : 4))
    throw new Error(`Expected ${isMint ? 5 : 4} Uniswap V3 liquidity topics`);
  const words = splitAbiWords(requireHex(log, "data"));
  if (words.length !== 3) throw new Error("Expected three Uniswap V3 liquidity data words");
  const transactionHash = requireFixedHex(log, "transactionHash", 32).toLowerCase();
  const logIndex = parseJsonRpcQuantity(log.logIndex, "logIndex");
  const blockNumber = parseJsonRpcQuantity(log.blockNumber, "blockNumber");
  const tickOffset = isMint ? 3 : 2;
  const payload = normalizedEvmLiquidityPayloadSchema.parse({
    schemaVersion: 1,
    protocolFamily: "UNISWAP_V3",
    poolAddress: requireFixedHex(log, "address", 20).toLowerCase(),
    owner: decodeIndexedAddress(topics[isMint ? 2 : 1]!),
    tickLower: Number(decodeSigned(topics[tickOffset]!.slice(2), 24)),
    tickUpper: Number(decodeSigned(topics[tickOffset + 1]!.slice(2), 24)),
    liquidityDelta: (isMint
      ? decodeUnsigned(words[0]!, 128)
      : -decodeUnsigned(words[0]!, 128)
    ).toString(),
  });
  return eventEnvelopeSchema.parse({
    eventId: canonicalEvmEventId(context.chainId, transactionHash, logIndex),
    chainId: context.chainId,
    ecosystem: "EVM",
    eventType: isMint ? "LIQUIDITY_ADDED" : "LIQUIDITY_REMOVED",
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
