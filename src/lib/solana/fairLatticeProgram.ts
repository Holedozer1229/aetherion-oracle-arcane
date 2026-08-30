/**
 * Fair lattice Solana program — client constants and PDA helpers.
 */

import "@/lib/bufferPolyfill";
import { PublicKey } from "@solana/web3.js";
import localnet from "./deployments/localnet.json";
import devnet from "./deployments/devnet.json";
import mainnet from "./deployments/mainnet-beta.json";

export const FAIR_LATTICE_PROGRAM_ID = new PublicKey(
  "ALe6YqHU3rwxw8FQhmSRjdK9sxMLqbDd9zyRVNmTymo6",
);

export const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
);

/** SPL associated token account address (same seeds as @solana/spl-token). */
export function associatedTokenAddress(
  mint: PublicKey,
  owner: PublicKey,
  allowOwnerOffCurve = false,
): PublicKey {
  if (!allowOwnerOffCurve && !PublicKey.isOnCurve(owner.toBuffer())) {
    throw new Error("Token owner must be on-curve unless allowOwnerOffCurve is set");
  }
  const [address] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  return address;
}

export const LATTICE_SEED = Buffer.from("lattice");
export const VAULT_SEED = Buffer.from("vault");
export const REF_ATTR_SEED = Buffer.from("ref_attr");
export const REF_CODE_LEN = 16;
export const MAX_FEE_BPS = 10_000;
export const BPS_DENOM = 1_000_000;

/** Default on-chain curve params (match customBondingCurve.ts). */
export const DEFAULT_P0_LAMPORTS = 100_000n; // 0.0001 SOL per token
export const DEFAULT_SCALE = 10_000_000n;
export const DEFAULT_N_CENTIS = 250;
export const DEFAULT_FEE_BPS = 10_000;
export const DEFAULT_INITIAL_SUPPLY = 10_000_000_000_000_000n; // 10M tokens × 1e9

export type ClusterName = "localnet" | "devnet" | "mainnet-beta";

export function deploymentFor(cluster: ClusterName) {
  if (cluster === "localnet") return localnet;
  if (cluster === "mainnet-beta") return mainnet;
  return devnet;
}

export function latticePda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([LATTICE_SEED], FAIR_LATTICE_PROGRAM_ID);
}

export function solVaultPda(lattice: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([VAULT_SEED, lattice.toBuffer()], FAIR_LATTICE_PROGRAM_ID);
}

export function referralAttributePda(
  referrer: PublicKey,
  trader: PublicKey,
  refCode: Uint8Array,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [REF_ATTR_SEED, referrer.toBuffer(), trader.toBuffer(), refCode],
    FAIR_LATTICE_PROGRAM_ID,
  );
}

export function refCodeBytes(code: string): Uint8Array {
  const buf = new Uint8Array(REF_CODE_LEN);
  const normalized = code.trim().toUpperCase().slice(0, REF_CODE_LEN);
  for (let i = 0; i < normalized.length; i++) buf[i] = normalized.charCodeAt(i);
  return buf;
}

export function clusterRpc(cluster: ClusterName): string {
  return deploymentFor(cluster).rpc;
}
