import { buildUnsignedEvmPlan, validateTestnetRoute } from "@lattice/domain";
import { evmChainProfiles } from "@lattice/domain";

const from = "0xc718D692bFb182861903F67A8Fe366E8FF9F9acB";
const to = "0x0000000000000000000000000000000000000002";
const targets = evmChainProfiles.filter((profile) => profile.key === "arc-testnet" || profile.key === "robinhood-testnet");
const output = [];
for (const profile of targets) {
  const rpc = async (method: string, params: unknown[]) => (await fetch(profile.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json() as { result?: string };
  const balance = await rpc("eth_getBalance", [from, "latest"]);
  const gas = await rpc("eth_estimateGas", [{ from, to, value: "0x1" }]);
  const plan = buildUnsignedEvmPlan({ chainId: String(profile.chainId), to, value: "1", gasLimit: Number.parseInt(gas.result ?? "0x5208", 16) });
  output.push({ chain: profile.name, chainId: profile.chainId, balanceWei: balance.result ?? null, estimatedGas: gas.result ?? null, route: validateTestnetRoute({ ecosystem: "EVM", chainId: String(profile.chainId), rpcUrl: profile.rpcUrl, signerReady: true }), plan, signed: false, broadcasted: false });
}
console.log(JSON.stringify({ ok: output.every((item) => item.plan.status === "UNSIGNED_PLAN"), from, output }, null, 2));
