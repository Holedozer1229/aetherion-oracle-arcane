/**
 * Lightweight SphinxOS hash — DCT-II projection over 51 boundary states.
 * No numpy; fixed BASIS table precomputed once. Safe for edge/client.
 * Matches sphinxhash.py semantics for short inputs.
 */
const PHI = (1 + Math.sqrt(5)) / 2;
const PRIME = 0xffffffff00000001n;

const BOUNDARY = [
  46, 76, 79, 26, 47, 55, 70, 59, 35, 50, 63, 146, 35, 88, 57, 95, 164, 89, 46, 88,
  98, 82, 112, 79, 73, 108, 46, 142, 128, 111, 97, 84, 71, 58, 45, 32, 19, 6, 13,
  24, 35, 46, 57, 68, 79, 90, 101, 112, 123, 134, 145,
];

const CHUNK = [0, 0, 1, 1, 0, 1, 0, 1];

function dctBasis(n = 51, k = 16): Int32Array[] {
  const out: Int32Array[] = [];
  for (let j = 0; j < k; j++) {
    const row = new Float64Array(n);
    let norm = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.cos((Math.PI / n) * (i + 0.5) * j);
      row[i] = v;
      norm += v * v;
    }
    norm = Math.sqrt(norm) || 1;
    const scaled = new Int32Array(n);
    for (let i = 0; i < n; i++) scaled[i] = Math.round((row[i] / norm) * 10000);
    out.push(scaled);
  }
  return out;
}

const BASIS = dctBasis();

function mod(a: bigint, m: bigint): bigint {
  const r = a % m;
  return r < 0n ? r + m : r;
}

/** 32-byte SphinxOS digest (4×u64 big-endian). */
export function sphinxHash(data: Uint8Array | string, prime = PRIME): Uint8Array {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const states = new Array<bigint>(51).fill(0n);
  for (let i = 0; i < bytes.length; i++) {
    const b = BigInt(bytes[i]);
    const idx = Number((BigInt(i) * 7n + b * 13n) % 51n);
    states[idx] = mod(states[idx] + b * BigInt(i + 1), prime);
  }
  for (let i = 0; i < 51; i++) {
    states[i] = mod(states[i] + BigInt(BOUNDARY[i]), prime);
  }
  const voices: bigint[] = [];
  for (let k = 0; k < 16; k++) {
    let acc = 0n;
    const basis = BASIS[k];
    for (let i = 0; i < 51; i++) {
      acc = mod(acc + states[i] * BigInt(basis[i]), prime);
    }
    voices.push(acc);
  }
  const act = voices.map((v) => mod(v * v * v, prime));
  const chunks: bigint[] = [];
  for (let ci = 0; ci < 8; ci++) {
    const s = mod(act[ci * 2] + act[ci * 2 + 1], prime);
    chunks.push(mod(s + BigInt(CHUNK[ci]), prime));
  }
  let L = chunks[0];
  let R = chunks[1];
  const chunkSum = chunks.reduce((a, b) => mod(a + b, prime), 0n);
  for (let ri = 0; ri < 8; ri++) {
    let f = mod(L * BigInt(ri + 1) + chunkSum, prime);
    f = mod(f * f * f, prime);
    const next = mod(L + f, prime);
    L = R;
    R = next;
  }
  const phiI = BigInt(Math.floor(PHI * 1_000_000));
  const atanI = BigInt(Math.floor(Math.atan(2) * 1_000_000));
  const mask = (1n << 64n) - 1n;
  const limbs = [L & mask, R & mask, (L * phiI) & mask, (R * atanI) & mask];
  const out = new Uint8Array(32);
  const view = new DataView(out.buffer);
  limbs.forEach((limb, i) => {
    // big-endian u64
    const hi = Number((limb >> 32n) & 0xffffffffn);
    const lo = Number(limb & 0xffffffffn);
    view.setUint32(i * 8, hi, false);
    view.setUint32(i * 8 + 4, lo, false);
  });
  return out;
}

export function sphinxHashHex(data: Uint8Array | string): string {
  return [...sphinxHash(data)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
