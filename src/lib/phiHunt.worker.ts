// Φ-guided BTC key hunt worker.
// Modes:
//  - "sweep": walk a linear range, measure Φ_nab at every step, log Goldilocks hits.
//  - "swarm": Φ-steered adaptive jumps + coherence-gated quantum tunneling.
// A "hit" is a scalar whose public key matches the target x-coordinate or the
// target address' hash160.

import { Point } from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import {
  CURVE_N,
  adaptiveJumpScale,
  buildNeighborhoodMatrix,
  computePhi,
  quantumTunnelingJump,
} from "./phiEngine";

export type HuntIn =
  | {
      type: "start";
      mode: "sweep" | "swarm";
      startHex: string;
      steps: number;
      matrixSize: number;
      phiEvery: number;
      targetX?: string;
      targetHash160?: string;
    }
  | { type: "stop" };

export type HuntOut =
  | {
      type: "progress";
      scanned: number;
      scalarHex: string;
      phiNab: number;
      phiTotal: number;
      coherence: number;
      goldilocks: number;
      tunnels: number;
      rate: number;
    }
  | { type: "goldilocks"; scalarHex: string; phiNab: number; coherence: number }
  | { type: "found"; scalarHex: string; pubkeyHex: string; hash160: string; wif: string }
  | { type: "done"; scanned: number; lastHex: string }
  | { type: "error"; message: string };

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function toHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

function b58encode(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = "";
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b === 0) out = "1" + out;
    else break;
  }
  return out;
}

export function hash160(bytes: Uint8Array): Uint8Array {
  return ripemd160(sha256(bytes));
}

export function scalarToWif(k: bigint, compressed = true): string {
  const key = k.toString(16).padStart(64, "0");
  const body = new Uint8Array(compressed ? 34 : 33);
  body[0] = 0x80;
  for (let i = 0; i < 32; i++) body[i + 1] = parseInt(key.slice(i * 2, i * 2 + 2), 16);
  if (compressed) body[33] = 0x01;
  const chk = sha256(sha256(body)).slice(0, 4);
  const full = new Uint8Array(body.length + 4);
  full.set(body);
  full.set(chk, body.length);
  return b58encode(full);
}

let stopped = false;

self.onmessage = (ev: MessageEvent<HuntIn>) => {
  const msg = ev.data;
  if (msg.type === "stop") {
    stopped = true;
    return;
  }
  stopped = false;
  try {
    run(msg);
  } catch (e) {
    (self as unknown as Worker).postMessage({
      type: "error",
      message: e instanceof Error ? e.message : String(e),
    } as HuntOut);
  }
};

function post(m: HuntOut) {
  (self as unknown as Worker).postMessage(m);
}

function run(cfg: Extract<HuntIn, { type: "start" }>) {
  const targetX = cfg.targetX ? cfg.targetX.replace(/^0x/, "").toLowerCase() : null;
  const targetH = cfg.targetHash160 ? cfg.targetHash160.toLowerCase() : null;

  let scalar = BigInt("0x" + cfg.startHex.replace(/^0x/, ""));
  if (scalar <= 0n) scalar = 1n;
  let goldilocks = 0;
  let tunnels = 0;
  let phiNab = 0.15;
  let phiTotal = 0.5;
  let coherence = 1;
  let scale = 8;
  const t0 = performance.now();

  for (let i = 0; i < cfg.steps; i++) {
    if (stopped) break;
    let P: Point;
    try {
      P = Point.BASE.multiply(scalar % CURVE_N || 1n);
    } catch {
      scalar = (scalar + 1n) % CURVE_N;
      continue;
    }
    const aff = P.toAffine();
    const xHex = aff.x.toString(16).padStart(64, "0");

    let matched = targetX ? xHex === targetX.padStart(64, "0") : false;
    let h160 = "";
    if (!matched && targetH) {
      h160 = toHex(hash160(P.toBytes(true)));
      matched = h160 === targetH;
    }
    if (matched) {
      post({
        type: "found",
        scalarHex: scalar.toString(16),
        pubkeyHex: toHex(P.toBytes(true)),
        hash160: h160 || toHex(hash160(P.toBytes(true))),
        wif: scalarToWif(scalar),
      });
      break;
    }

    // Measure the local consciousness metric periodically (it is expensive).
    if (i % cfg.phiEvery === 0) {
      const phi = computePhi(buildNeighborhoodMatrix(P, cfg.matrixSize), cfg.matrixSize);
      phiNab = phi.nab;
      phiTotal = phi.total;
      coherence = phi.coherence;
      scale = adaptiveJumpScale(phi.nab);
      if (phi.inGoldilocks) {
        goldilocks++;
        post({
          type: "goldilocks",
          scalarHex: scalar.toString(16),
          phiNab: phi.nab,
          coherence: phi.coherence,
        });
      }
      const elapsed = (performance.now() - t0) / 1000;
      post({
        type: "progress",
        scanned: i,
        scalarHex: scalar.toString(16),
        phiNab,
        phiTotal,
        coherence,
        goldilocks,
        tunnels,
        rate: elapsed > 0 ? i / elapsed : 0,
      });
    }

    if (cfg.mode === "sweep") {
      scalar = (scalar + 1n) % CURVE_N;
    } else {
      const jump = quantumTunnelingJump(scalar, phiNab);
      if (jump.tunneled) {
        tunnels++;
        scalar = jump.next;
      } else {
        const local = (aff.x % BigInt(2 ** scale)) + 1n;
        scalar = (scalar + local) % CURVE_N;
      }
    }
  }

  post({ type: "done", scanned: cfg.steps, lastHex: scalar.toString(16) });
}
