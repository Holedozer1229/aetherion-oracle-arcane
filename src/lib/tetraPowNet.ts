import type { TetraBlock, TetraPowView } from "@/lib/tetraPow";
import { buildGenesis, buildTetraView, TETRA_DIFFICULTY_BITS, verifyBlock } from "@/lib/tetraPow";

const STORAGE_KEY = "aetherion-tetra-pow-chain-v1";
export const TETRA_POW_CHANNEL = "aetherion-tetra-pow";

function genesisChain(): TetraBlock[] {
  return [buildGenesis(TETRA_DIFFICULTY_BITS)];
}

function validChain(chain: unknown): chain is TetraBlock[] {
  if (!Array.isArray(chain) || chain.length === 0) return false;
  return chain.every((block, index) => {
    if (!block || typeof block !== "object") return false;
    const prev = index === 0 ? null : (chain[index - 1] as TetraBlock);
    return verifyBlock(block as TetraBlock, prev ?? undefined);
  });
}

export function loadTetraChain(): TetraBlock[] {
  if (typeof localStorage === "undefined") return genesisChain();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return genesisChain();
    const parsed = JSON.parse(raw) as unknown;
    if (validChain(parsed)) return parsed;
  } catch {
    /* reset */
  }
  return genesisChain();
}

export function persistTetraChain(chain: TetraBlock[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chain));
}

export function adoptLongerChain(local: TetraBlock[], remote: TetraBlock[]): TetraBlock[] {
  if (!validChain(remote)) return local;
  if (remote.length > local.length) return remote;
  return local;
}

export function appendMinedBlock(chain: TetraBlock[], block: TetraBlock): TetraBlock[] {
  const tip = chain[chain.length - 1];
  if (!verifyBlock(block, tip)) return chain;
  return [...chain, block];
}

export function tetraViewFromChain(chain: TetraBlock[]): TetraPowView {
  return buildTetraView(chain);
}

export async function gossipTetraChain(chain: TetraBlock[]): Promise<TetraBlock[] | null> {
  persistTetraChain(chain);
  if (typeof BroadcastChannel !== "undefined") {
    try {
      new BroadcastChannel(TETRA_POW_CHANNEL).postMessage({ kind: "tetra-chain", chain });
    } catch {
      /* ignore */
    }
  }
  if (typeof fetch === "undefined") return null;
  try {
    const res = await fetch("/api/tetra-pow", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chain }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { chain?: unknown };
    return validChain(body.chain) ? body.chain : null;
  } catch {
    return null;
  }
}

export async function fetchTetraPeer(): Promise<TetraBlock[] | null> {
  if (typeof fetch === "undefined") return null;
  try {
    const res = await fetch("/api/tetra-pow");
    if (!res.ok) return null;
    const body = (await res.json()) as { chain?: unknown };
    return validChain(body.chain) ? body.chain : null;
  } catch {
    return null;
  }
}
