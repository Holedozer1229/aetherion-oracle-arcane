/**
 * Mainnet-only RPC guard for treasure scripts.
 * Refuses Sepolia, Hardhat, and other non-mainnet chainIds before broadcast.
 */
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { assertEthereumMainnet, assertMainnetEnvChainId, assertZkSyncEraMainnet } from "../../src/lib/mainnetOnly.ts";
import { ethereumRpc, zksyncRpc } from "../../src/lib/mainnetRpc.ts";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [zksyncRpc()] } },
};

export async function guardEthereumMainnetRpc(rpcUrl = ethereumRpc()) {
  assertMainnetEnvChainId();
  const client = createPublicClient({
    chain: mainnet,
    transport: http(rpcUrl),
  });
  await assertEthereumMainnet(client, "ETHEREUM_RPC");
  return client;
}

export async function guardZkSyncEraMainnetRpc(rpcUrl = zksyncRpc()) {
  const client = createPublicClient({
    chain: zksync,
    transport: http(rpcUrl),
  });
  await assertZkSyncEraMainnet(client, "ZKSYNC_RPC");
  return client;
}
