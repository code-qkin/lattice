export interface EvmChainProfile {
  key: "arc-testnet" | "robinhood-testnet";
  name: string;
  chainId: number;
  rpcUrl: string;
  wsUrl: string;
  nativeSymbol: string;
  explorerUrl: string;
  confirmations: number;
}

export const evmChainProfiles: readonly EvmChainProfile[] = [
  { key: "arc-testnet", name: "Arc Testnet", chainId: 5042002, rpcUrl: "https://rpc.testnet.arc.network", wsUrl: "wss://rpc.testnet.arc.network", nativeSymbol: "USDC", explorerUrl: "https://testnet.arcscan.app", confirmations: 1 },
  { key: "robinhood-testnet", name: "Robinhood Chain Testnet", chainId: 46630, rpcUrl: "https://rpc.testnet.chain.robinhood.com", wsUrl: "wss://feed.testnet.chain.robinhood.com", nativeSymbol: "ETH", explorerUrl: "https://explorer.testnet.chain.robinhood.com", confirmations: 1 },
];

export function getEvmChainProfile(key: EvmChainProfile["key"]): EvmChainProfile {
  const profile = evmChainProfiles.find((candidate) => candidate.key === key);
  if (!profile) throw new Error(`Unknown EVM chain profile: ${key}`);
  return profile;
}
