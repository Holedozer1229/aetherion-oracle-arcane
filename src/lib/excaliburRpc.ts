/**
 * Excalibur JSON-RPC client for the Aetherion Oracle (Caduceus).
 * 
 * Links aetherion-oracle.com ↔ excaliburcrypto.com via JSON-RPC.
 * The Oracle makes GET requests (query chain state) and PUSH requests
 * (submit transactions) to the Excalibur node.
 * 
 * The node endpoint is configured via EXCALIBUR_RPC_URL. Browser requests
 * use /api/excalibur-rpc, handled by Vite locally and the Vercel function
 * in production.
 * 
 * Security: all fetch calls use AbortController with a 30-second timeout
 * to prevent hanging connections.
 */

const RPC_URL = typeof window !== "undefined"
  ? "/api/excalibur-rpc"
  : (typeof process !== "undefined" ? process.env.EXCALIBUR_RPC_URL : null) || "http://127.0.0.1:9432";

const RPC_TIMEOUT_MS = 30_000;  // 30 seconds

let idCounter = 0;

export async function excaliburRpc<T = unknown>(
  method: string,
  params: unknown[] = []
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);
  try {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++idCounter, method, params }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Excalibur RPC ${method} failed: HTTP ${res.status}`);
    const json = (await res.json()) as {
      result?: T;
      error?: string | { message?: string; code?: number };
    };
    if (json.error) {
      const message = typeof json.error === "string" ? json.error : json.error.message || "unknown RPC error";
      throw new Error(`Excalibur RPC ${method}: ${message}`);
    }
    return json.result as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Excalibur RPC ${method} timed out after ${RPC_TIMEOUT_MS}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

// GET: Query chain state
export const excaliburGet = {
  blockCount: () => excaliburRpc<number>("getblockcount"),
  blockHash: (height: number) => excaliburRpc<string>("getblockbyheight", [height]),
  blockSummary: <T = unknown>(identifier: number | string) =>
    excaliburRpc<T>("getblocksummary", [identifier]),
  recentBlocks: <T = unknown[]>(count = 12) =>
    excaliburRpc<T>("getrecentblocks", [count]),
  block: (hash: string) => excaliburRpc<unknown>("getblock", [hash]),
  mempool: <T = { size: number; bytes: number; transactions: { txid: string; size_bytes: number }[] }>() =>
    excaliburRpc<T>("getmempoolinfo"),
  peerInfo: () => excaliburRpc<unknown[]>("getpeerinfo"),
  networkInfo: <T = { connections: number; network_active: boolean }>() =>
    excaliburRpc<T>("getnetworkinfo"),
  metrics: <T = unknown>() => excaliburRpc<T>("getmetrics"),
};

// PUSH: Submit to chain
export const excaliburPush = {
  sendTransaction: (hex: string) => excaliburRpc<string>("sendrawtransaction", [hex]),
};
