/**
 * Load fair_lattice IDL + manifest from the React static server (/solana/*).
 * Falls back to bundled IDL when offline or during SSR.
 */

import type { Idl } from "@coral-xyz/anchor";
import bundledIdl from "./fair_lattice.json";
import type { ClusterName } from "./fairLatticeProgram";

export type HostedSolanaManifest = {
  name: string;
  description?: string;
  version: string;
  hosted: boolean;
  generatedAt: string;
  idl: string;
  programBinary?: string;
  programBinarySha256?: string;
  defaultCluster: ClusterName;
  clusters: Record<
    string,
    { programId: string; rpc: string; deployment: string }
  >;
  active: {
    cluster: ClusterName;
    programId: string;
    rpc: string;
    lattice?: string;
    mint?: string;
  };
};

const MANIFEST_PATH = "/solana/manifest.json";
const IDL_PATH = "/solana/fair_lattice.json";

let manifestCache: HostedSolanaManifest | null | undefined;
let idlCache: Idl | null | undefined;

export async function fetchHostedManifest(): Promise<HostedSolanaManifest | null> {
  if (manifestCache !== undefined) return manifestCache;
  if (typeof fetch === "undefined") {
    manifestCache = null;
    return null;
  }
  try {
    const res = await fetch(MANIFEST_PATH, { cache: "no-cache" });
    if (!res.ok) throw new Error(`manifest ${res.status}`);
    manifestCache = (await res.json()) as HostedSolanaManifest;
    return manifestCache;
  } catch {
    manifestCache = null;
    return null;
  }
}

export async function fetchHostedIdl(): Promise<Idl> {
  if (idlCache) return idlCache;
  if (typeof fetch !== "undefined") {
    try {
      const res = await fetch(IDL_PATH, { cache: "no-cache" });
      if (res.ok) {
        idlCache = (await res.json()) as Idl;
        return idlCache;
      }
    } catch {
      /* bundled fallback */
    }
  }
  idlCache = bundledIdl as Idl;
  return idlCache;
}

/** Dev: proxy via Vite /solana-rpc. Prod: manifest RPC or cluster default. */
export async function resolveSolanaRpc(cluster: ClusterName): Promise<string> {
  const manifest = await fetchHostedManifest();
  const fromManifest = manifest?.clusters[cluster]?.rpc ?? manifest?.active?.rpc;
  if (fromManifest && !import.meta.env.DEV) return fromManifest;

  if (import.meta.env.DEV) {
    if (cluster === "localnet") return "http://127.0.0.1:8899";
    return "/solana-rpc";
  }

  return cluster === "localnet"
    ? "http://127.0.0.1:8899"
    : cluster === "mainnet-beta"
      ? "https://api.mainnet-beta.solana.com"
      : fromManifest ?? "https://api.devnet.solana.com";
}

export function hostedProgramUrls(origin = "") {
  const base = origin.replace(/\/$/, "");
  return {
    manifest: `${base}${MANIFEST_PATH}`,
    idl: `${base}${IDL_PATH}`,
    devnetDeployment: `${base}/solana/deployments/devnet.json`,
  };
}
