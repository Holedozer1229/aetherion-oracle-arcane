/**
 * TetraMerkaba-PoW (TM-PoW) — combined Tetra-PoW + Merkaba geometry hash.
 *
 * Designed as a RandomX-*class* CPU PoW for the EXCAL lattice — NOT valid on
 * Monero mainnet (which requires RandomX consensus).
 *
 * Architecture (replaces RandomX phases conceptually):
 *
 *   RandomX                    TM-PoW equivalent
 *   ─────────────────────────  ─────────────────────────────────────
 *   Blake2b input hash         tetraHash(preimage) — tetra ingress
 *   Program generation         merkaba geometry digest — "program seed"
 *   2GB scratchpad             merkabaSixFoldScratchpad — memory-hard (configurable)
 *   VM execution loop          tetra lane walk + six-fold merkaba mix rounds
 *   Final Blake2b              tetraHash egress + merkaba geometry seal
 *
 * Properties:
 *   - CPU-friendly (SHA-256 + XOR lanes, no ASIC-optimal single pass)
 *   - Memory-hard lite (256KB–2MB scratchpad vs RandomX 2GB)
 *   - Reversible geometry ledger available via merkabaUnfold (attestation)
 *   - Deterministic, auditable phases
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { tetraHash, meetsDifficulty } from "../tetraPow";
import { hexagramSequenceHash, mixXor, toHex } from "../sacredGeometry/hexagramSequenceHash";

export const TM_POW_VERSION = "1.0.0";
export const TM_POW_ALGO = "tm-pow";
export const TM_POW_DEFAULT_SCRATCH_KIB = 256;
export const TM_POW_DEFAULT_ROUNDS = 8192;

export const TM_POW_HONESTY =
  "TetraMerkaba-PoW combines Tetra four-lane hash + Merkaba geometry memory walk. It is a RandomX-style CPU PoW candidate for EXCAL/Tetra chain — it does NOT satisfy Monero mainnet RandomX consensus. Pools running rx/0 will reject TM-PoW hashes.";

export type TetraMerkabaPowOptions = {
  /** Scratchpad size in KiB (default 256). RandomX uses ~2048MB. */
  scratchpadKiB?: number;
  /** VM-style mixing rounds (default 8192). */
  rounds?: number;
};

export type TetraMerkabaPowTrace = {
  tetraIngressHex: string;
  programSeedHex: string;
  scratchpadBytes: number;
  rounds: number;
  egressHex: string;
  digestHex: string;
};

function concat(...parts: Uint8Array[]): Uint8Array {
  const n = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/**
 * Six-fold Merkaba scratchpad — memory region seeded from geometry lanes.
 * Each of 6 rhombi contributes scratch stripes (RandomX scratchpad analog).
 */
export function merkabaSixFoldScratchpad(seed: Uint8Array, sizeBytes: number): Uint8Array {
  const pad = new Uint8Array(sizeBytes);
  const stripe = Math.ceil(sizeBytes / 6);
  for (let lane = 0; lane < 6; lane++) {
    let block = sha256(concat(seed, utf8(`tm-scratch-lane|${lane}`)));
    for (let offset = 0; offset < stripe; offset += 32) {
      const geo = hexagramSequenceHash(block, { mode: "geometry" });
      const pos = lane * stripe + offset;
      if (pos >= sizeBytes) break;
      const n = Math.min(32, sizeBytes - pos);
      pad.set(geo.subarray(0, n), pos);
      block = sha256(concat(block, geo));
    }
  }
  return pad;
}

/**
 * Core TM-PoW hash — Tetra ingress → Merkaba program → scratchpad walk → seal.
 */
export function tetraMerkabaPow(
  preimage: Uint8Array,
  options?: TetraMerkabaPowOptions,
): Uint8Array {
  return tetraMerkabaPowDetailed(preimage, options).digest;
}

export function tetraMerkabaPowDetailed(
  preimage: Uint8Array,
  options?: TetraMerkabaPowOptions,
): TetraMerkabaPowTrace & { digest: Uint8Array } {
  const scratchKiB = options?.scratchpadKiB ?? TM_POW_DEFAULT_SCRATCH_KIB;
  const rounds = options?.rounds ?? TM_POW_DEFAULT_ROUNDS;
  const scratchBytes = scratchKiB * 1024;

  // Phase A: Tetra ingress (RandomX Blake2b input analog)
  const tetraIngress = tetraHash(preimage);

  // Phase B: Merkaba geometry program seed (RandomX program key analog)
  const programSeed = hexagramSequenceHash(tetraIngress, { mode: "geometry" });

  // Phase C: Memory-hard scratchpad
  const scratch = merkabaSixFoldScratchpad(programSeed, scratchBytes);

  // Phase D: Tetra-Merkaba VM loop (RandomX VM execution analog)
  let state = programSeed;
  for (let r = 0; r < rounds; r++) {
    const lane = r & 3;
    const idx =
      (((state[r % 32]! << 8) | state[(r + 7) % 32]!) >>> 0) % Math.max(1, scratch.length - 32);
    const memSlice = scratch.subarray(idx, idx + 32);
    state = tetraHash(concat(preimage, state, Uint8Array.of(lane), memSlice));
    if (r % 6 === 5) {
      state = hexagramSequenceHash(state, { mode: "geometry" });
    }
  }

  // Phase E: Tetra egress + Merkaba final seal
  const egress = tetraHash(concat(preimage, state, tetraIngress));
  const digest = hexagramSequenceHash(egress, { mode: "geometry" });

  return {
    tetraIngressHex: toHex(tetraIngress),
    programSeedHex: toHex(programSeed),
    scratchpadBytes: scratchBytes,
    rounds,
    egressHex: toHex(egress),
    digestHex: toHex(digest),
    digest,
  };
}

/** Compare TM-PoW vs RandomX feature matrix (documentation). */
export function tmPowVsRandomXMatrix(): Array<{ feature: string; randomX: string; tmPow: string }> {
  return [
    { feature: "Consensus on Monero mainnet", randomX: "Required (rx/0)", tmPow: "Not accepted" },
    { feature: "Primary hash", randomX: "RandomX VM + Blake2b", tmPow: "Tetra lanes + Merkaba geometry" },
    { feature: "Memory", randomX: "~2 GB scratchpad", tmPow: "256KB–2MB six-fold scratchpad (configurable)" },
    { feature: "CPU intent", randomX: "General-purpose CPU", tmPow: "General-purpose CPU (SHA-256 heavy)" },
    { feature: "Program per block", randomX: "RandomX program from key", tmPow: "Merkaba geometry program seed" },
    { feature: "Reversible ledger", randomX: "No", tmPow: "Yes (merkabaUnfold for geometry mode)" },
    { feature: "Valid chain", randomX: "Monero", tmPow: "EXCAL Tetra-PoW / lab fork only" },
  ];
}

/** Mine with TM-PoW on arbitrary preimage template (nonce appended as u32 le). */
export function mineTetraMerkabaPow(p: {
  buildPreimage: (nonce: number) => Uint8Array;
  bits: number;
  maxHashes?: number;
  startNonce?: number;
  powOptions?: TetraMerkabaPowOptions;
}): {
  found: boolean;
  nonce: number;
  hashesTried: number;
  digestHex: string | null;
  trace: TetraMerkabaPowTrace | null;
} {
  const max = p.maxHashes ?? 500_000;
  const start = p.startNonce ?? 0;
  for (let n = start; n < start + max; n++) {
    const preimage = p.buildPreimage(n);
    const detailed = tetraMerkabaPowDetailed(preimage, p.powOptions);
    if (meetsDifficulty(detailed.digestHex, p.bits)) {
      return {
        found: true,
        nonce: n,
        hashesTried: n - start + 1,
        digestHex: detailed.digestHex,
        trace: detailed,
      };
    }
  }
  return { found: false, nonce: start + max - 1, hashesTried: max, digestHex: null, trace: null };
}

/** Monero-shaped 76-byte blob + nonce u32 for lab TM-PoW (NOT valid RandomX hash). */
export function buildMoneroLabPreimage(p: {
  blob76: Uint8Array;
  nonce: number;
}): Uint8Array {
  if (p.blob76.length !== 76) throw new Error("Monero hashing blob must be 76 bytes");
  const out = new Uint8Array(80);
  out.set(p.blob76);
  new DataView(out.buffer).setUint32(76, p.nonce >>> 0, true);
  return out;
}

/** XOR-combine tetra + merkaba for hybrid block header binding. */
export function tetraMerkabaBind(tetraTipHash: string, message: Uint8Array): string {
  const tip = fromHexSafe(tetraTipHash);
  const t = tetraHash(concat(message, tip));
  const m = hexagramSequenceHash(concat(t, message), { mode: "geometry" });
  return toHex(mixXor([t, m]));
}

function fromHexSafe(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "").padEnd(64, "0").slice(0, 64);
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function tmPowTraceLines(preimageLabel: string, options?: TetraMerkabaPowOptions): string[] {
  const sample = tetraMerkabaPowDetailed(utf8(preimageLabel), options);
  return [
    "TETRA-MERKABA-PoW (TM-PoW) — RandomX replacement candidate for EXCAL chain",
    TM_POW_HONESTY,
    "",
    `tetra ingress · ${sample.tetraIngressHex.slice(0, 24)}…`,
    `program seed · ${sample.programSeedHex.slice(0, 24)}…`,
    `scratchpad · ${sample.scratchpadBytes} bytes (six-fold Merkaba lanes)`,
    `rounds · ${sample.rounds}`,
    `egress · ${sample.egressHex.slice(0, 24)}…`,
    `digest · ${sample.digestHex}`,
    "",
    "RandomX vs TM-PoW:",
    ...tmPowVsRandomXMatrix().map((r) => `  ${r.feature}: RX=${r.randomX} | TM=${r.tmPow}`),
  ];
}
