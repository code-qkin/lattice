import { evmChainProfiles } from "@lattice/domain";
for (const profile of evmChainProfiles) {
  const response = await fetch(profile.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) });
  const payload = await response.json() as { result?: string };
  const actual = Number.parseInt(payload.result ?? "0x0", 16);
  console.log(JSON.stringify({ key: profile.key, configuredChainId: profile.chainId, rpc: profile.rpcUrl, rpcChainId: actual, matches: actual === profile.chainId }));
}
