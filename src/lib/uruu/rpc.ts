/** Minimal JSON-RPC helper. All chain numbers stay BigInt. */

export const RPC_STORAGE_KEY = "uruu.rpcUrl";
export const DEMO_STORAGE_KEY = "uruu.demoMode";
export const THEME_STORAGE_KEY = "uruu.theme";

export const DEFAULT_RPC_URL = "https://ethereum-rpc.publicnode.com";

let idCounter = 0;

export async function rpcCall<T = unknown>(
  url: string,
  method: string,
  params: unknown[] = [],
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++idCounter, method, params }),
  });
  if (!res.ok) throw new Error(`RPC ${method} failed: HTTP ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error) throw new Error(`RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

export function hexToBig(hex: string | null | undefined): bigint {
  if (!hex) return 0n;
  return BigInt(hex);
}

export type RpcBlock = {
  number: string;
  hash: string;
  parentHash: string;
  timestamp: string;
  gasUsed: string;
  gasLimit: string;
  baseFeePerGas?: string;
  miner?: string;
  stateRoot?: string;
  transactionsRoot?: string;
  receiptsRoot?: string;
  extraData?: string;
  nonce?: string;
  difficulty?: string;
  size?: string;
  transactions: string[];
};

export type ChainStatus = {
  height: bigint;
  gasPrice: bigint;
  chainId: bigint;
};

export async function fetchStatus(url: string): Promise<ChainStatus> {
  const [height, gasPrice, chainId] = await Promise.all([
    rpcCall<string>(url, "eth_blockNumber"),
    rpcCall<string>(url, "eth_gasPrice"),
    rpcCall<string>(url, "eth_chainId"),
  ]);
  return { height: hexToBig(height), gasPrice: hexToBig(gasPrice), chainId: hexToBig(chainId) };
}

export async function fetchBlocks(url: string, from: bigint, count = 25): Promise<RpcBlock[]> {
  const heights: bigint[] = [];
  for (let i = 0n; i < BigInt(count) && from - i >= 0n; i++) heights.push(from - i);
  const blocks = await Promise.all(
    heights.map((h) => rpcCall<RpcBlock | null>(url, "eth_getBlockByNumber", [`0x${h.toString(16)}`, false])),
  );
  return blocks.filter((b): b is RpcBlock => Boolean(b));
}

export function formatGwei(wei: bigint): string {
  const gwei = Number(wei) / 1e9;
  return `${gwei.toFixed(gwei < 1 ? 4 : 2)} gwei`;
}

export function truncateHex(hex: string, lead = 10, tail = 8): string {
  if (!hex || hex.length <= lead + tail + 1) return hex;
  return `${hex.slice(0, lead)}…${hex.slice(-tail)}`;
}

export function relativeTime(tsSeconds: bigint): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(tsSeconds));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
