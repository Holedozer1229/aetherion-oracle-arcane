/**
 * EXCAL Public Node status client.
 *
 * Reads the public, read-only HTTPS status endpoint exposed by the
 * EXCAL fork full node deployment (node.aetherion-oracle.com).
 *
 * Security contract:
 * - The node's unauthenticated JSON-RPC (127.0.0.1:9432) is NEVER called
 *   from the browser. Only the public /api/status HTTPS endpoint is used.
 * - No RPC URL or credential is referenced here.
 * - The response is validated against the published schema before use;
 *   invalid or unreachable responses surface as "unknown", never as
 *   fabricated zeros or heights.
 */

export const EXCAL_STATUS_URL = "https://node.aetherion-oracle.com/api/status";
export const EXCAL_P2P_ADDRESS = "node.aetherion-oracle.com:9433";

export type ExcalNodeStatus = {
  network: string;
  online: boolean;
  height: number;
  tipHash: string;
  peerCount: number;
  syncStatus: string;
  updatedAt: string;
};

export type ExcalStatusResult =
  | { kind: "ok"; status: ExcalNodeStatus; fetchedAt: number }
  | { kind: "unavailable"; reason: string; fetchedAt: number };

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/**
 * Validate the raw JSON against the status schema contract.
 * Returns null when any field is missing or mistyped.
 */
export function parseExcalNodeStatus(raw: unknown): ExcalNodeStatus | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;

  if (typeof record.network !== "string" || record.network.length === 0) return null;
  if (typeof record.online !== "boolean") return null;
  if (!isNonNegativeInteger(record.height)) return null;
  if (typeof record.tip_hash !== "string") return null;
  if (!isNonNegativeInteger(record.peer_count)) return null;
  if (typeof record.sync_status !== "string" || record.sync_status.length === 0) return null;
  if (typeof record.updated_at !== "string") return null;
  const updatedMs = Date.parse(record.updated_at);
  if (Number.isNaN(updatedMs)) return null;

  return {
    network: record.network,
    online: record.online,
    height: record.height,
    tipHash: record.tip_hash,
    peerCount: record.peer_count,
    syncStatus: record.sync_status,
    updatedAt: record.updated_at,
  };
}

/**
 * Fetch and validate the public node status. Never throws; an unreachable
 * endpoint or invalid payload returns { kind: "unavailable" } so the UI
 * can honestly show "Node not connected / deployment pending".
 */
export async function fetchExcalNodeStatus(signal?: AbortSignal): Promise<ExcalStatusResult> {
  const fetchedAt = Date.now();
  try {
    const res = await fetch(EXCAL_STATUS_URL, {
      method: "GET",
      headers: { accept: "application/json" },
      signal,
    });
    if (!res.ok) {
      return { kind: "unavailable", reason: `Status endpoint returned HTTP ${res.status}.`, fetchedAt };
    }
    const raw: unknown = await res.json();
    const status = parseExcalNodeStatus(raw);
    if (!status) {
      return { kind: "unavailable", reason: "Status endpoint returned data that does not match the expected schema.", fetchedAt };
    }
    return { kind: "ok", status, fetchedAt };
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === "AbortError") {
      return { kind: "unavailable", reason: "Status request was cancelled.", fetchedAt };
    }
    return {
      kind: "unavailable",
      reason: "Status endpoint is not reachable yet.",
      fetchedAt,
    };
  }
}
