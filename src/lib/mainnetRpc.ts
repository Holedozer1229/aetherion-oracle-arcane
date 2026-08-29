/**
 * Canonical public RPCs for mainnet operator scripts.
 * eth.llamarpc.com 403s from many clouds — use publicnode.
 */

export const ETHEREUM_RPC_DEFAULT = "https://ethereum.publicnode.com";
export const ZKSYNC_RPC_DEFAULT = "https://mainnet.era.zksync.io";

export function ethereumRpc(override?: string): string {
  return override || process.env.ETHEREUM_RPC || ETHEREUM_RPC_DEFAULT;
}

export function zksyncRpc(override?: string): string {
  return override || process.env.ZKSYNC_RPC || ZKSYNC_RPC_DEFAULT;
}
