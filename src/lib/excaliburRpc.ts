/**
 * Excalibur JSON-RPC client for the Aetherion Oracle (Caduceus).
 * 
 * Links aetherion-oracle.com ↔ excaliburcrypto.com via JSON-RPC.
 * The Oracle makes GET requests (query chain state) and PUSH requests
 * (submit transactions) to the Excalibur node.
 * 
 * The node endpoint is configured via EXCALIBUR_RPC_URL env var.
 * In production (Vercel), this goes through /api/excalibur-rpc proxy
 * to avoid exposing the node directly.
 */

const RPC_URL = typeof window !== "undefined" 
  ? "/api/excalibur-rpc"  // Browser: use Vercel proxy
  : process.env.EXCALIBUR_RPC_URL || "http://127.0.0.1:9332";  // Server: direct

let idCounter = 0;

export async function excaliburRpc<T = unknown>(
  method: string,
  params: unknown[] = []
): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++idCounter, method, params }),
  });
  if (!res.ok) throw new Error(`Excalibur RPC ${method} failed: HTTP ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { message: string; code: number } };
  if (json.error) throw new Error(`Excalibur RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

// GET: Query chain state
export const excaliburGet = {
  blockCount: () => excaliburRpc<number>("getblockcount"),
  blockHash: (height: number) => excaliburRpc<string>("getblockhash", [height]),
  block: (hash: string) => excaliburRpc<unknown>("getblock", [hash]),
  balance: (address: string) => excaliburRpc<number>("getbalance", [address]),
  mempool: () => excaliburRpc<unknown[]>("getmempoolinfo"),
  peerInfo: () => excaliburRpc<unknown[]>("getpeerinfo"),
};

// PUSH: Submit to chain
export const excaliburPush = {
  sendTransaction: (hex: string) => excaliburRpc<string>("sendrawtransaction", [hex]),
  generateBlock: () => excaliburRpc<string>("generate", [1]),
};
