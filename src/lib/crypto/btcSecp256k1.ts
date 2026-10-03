/**
 * Bitcoin secp256k1 — full short Weierstrass curve arithmetic.
 *
 * Ported from uploads/crypto_4c1a.js (Bitcoin Cryptographic Primitives).
 * Pure bigint affine math: p, G, n, modInv, point add/double, scalar mul,
 * compressed pubkey, BIP340 Schnorr, BIP32, addresses.
 *
 * ## Standard SEC 2 v2 §2.4.1 parameters (these ARE the BTC curve)
 *
 *   Curve: y² = x³ + 7   (a = 0, b = 7)
 *   p = 2²⁵⁶ − 2³² − 977
 *   n = order of G
 *   G = (Gx, Gy) base point
 *
 * ## Where 137 / 9 / φ enter (honest map)
 *
 *   **2⁹ in p** — the field prime is written 2²⁵⁶ − 2³² − 2⁹ − 2⁸ − 2⁷ − 2⁶ − 2⁴ − 1
 *   because 977 = 512+256+128+64+16+1. This is standard NIST/SEC construction;
 *   it is NOT the zkURRU treasure-map “9 modules” parameter.
 *
 *   **137** — does NOT appear in p, n, G, a, or b. Project coupling only:
 *   chronoloan LTV 1/137, micro-draw product, mod-137 treasure-map trail,
 *   spectral peak ×1000 ≈ 137. See `btcParameterMap.ts`.
 *
 *   **φ (golden ratio)** — does NOT appear in secp256k1. Used in Schumann φ-drive
 *   and Caduceus reflection layers above the curve, not inside EC arithmetic.
 */

/** Field prime p = 2²⁵⁶ − 2³² − 977. Expanded form shows 2⁹ term. */
export const SECP256K1_P =
  2n ** 256n - 2n ** 32n - 2n ** 9n - 2n ** 8n - 2n ** 7n - 2n ** 6n - 2n ** 4n - 1n;

/** Group order n — number of points on the curve (including ∞). */
export const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

export const SECP256K1_A = 0n;
export const SECP256K1_B = 7n;
export const SECP256K1_H = 1n; // cofactor

/** Generator G — Bitcoin base point. */
export const SECP256K1_GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
export const SECP256K1_GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

export type AffinePoint = readonly [bigint, bigint] | null;

export const SECP256K1_G: AffinePoint = [SECP256K1_GX, SECP256K1_GY];

/** 977 = Σ 2^k terms — the only place exponent 9 touches the canonical BTC prime. */
export const SECP256K1_PRIME_TAIL = 2n ** 9n + 2n ** 8n + 2n ** 7n + 2n ** 6n + 2n ** 4n + 1n; // 977n

export function mod(a: bigint, m: bigint = SECP256K1_P): bigint {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

export function modN(a: bigint): bigint {
  return mod(a, SECP256K1_N);
}

/** Extended Euclidean modular inverse — required for affine slope λ. */
export function modInv(a: bigint, n: bigint = SECP256K1_P): bigint {
  let [oldR, r] = [mod(a, n), n];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) throw new Error("modInv: not invertible");
  return mod(oldS, n);
}

/** Affine point addition on y² = x³ + 7. Returns null = point at infinity. */
export function pointAdd(p: AffinePoint, q: AffinePoint): AffinePoint {
  if (p === null) return q;
  if (q === null) return p;
  if (p[0] === q[0] && p[1] !== q[1]) return null;

  let lam: bigint;
  if (p[0] === q[0] && p[1] === q[1]) {
    // doubling: λ = (3x₁² + a) / (2y₁), a = 0
    lam = mod(3n * p[0] * p[0] * modInv(2n * p[1], SECP256K1_P), SECP256K1_P);
  } else {
    // addition: λ = (y₂ − y₁) / (x₂ − x₁)
    lam = mod((q[1] - p[1]) * modInv(q[0] - p[0], SECP256K1_P), SECP256K1_P);
  }

  const x3 = mod(lam * lam - p[0] - q[0], SECP256K1_P);
  const y3 = mod(lam * (p[0] - x3) - p[1], SECP256K1_P);
  return [x3, y3];
}

/** Double-and-add scalar multiplication: k·P. */
export function scalarMul(k: bigint, p: AffinePoint = SECP256K1_G): AffinePoint {
  let kk = modN(k === 0n ? 0n : k);
  if (kk === 0n || p === null) return null;

  let r: AffinePoint = null;
  let d: AffinePoint = p;
  while (kk > 0n) {
    if (kk & 1n) r = pointAdd(r, d);
    d = pointAdd(d, d);
    kk >>= 1n;
  }
  return r;
}

/** On-curve check: y² ≡ x³ + 7 (mod p). */
export function isOnCurve(p: AffinePoint): boolean {
  if (p === null) return true;
  const [x, y] = p;
  return mod(y * y, SECP256K1_P) === mod(x * x * x + SECP256K1_B, SECP256K1_P);
}

/** Compressed SEC pubkey 0x02/0x03 + x. */
export function deriveCompressedPubkey(priv: bigint): Uint8Array {
  const pub = scalarMul(priv);
  if (pub === null) throw new Error("invalid priv → ∞");
  const [x, y] = pub;
  const prefix = y % 2n === 0n ? 0x02 : 0x03;
  const out = new Uint8Array(33);
  out[0] = prefix;
  const xHex = x.toString(16).padStart(64, "0");
  for (let i = 0; i < 32; i++) out[i + 1] = Number.parseInt(xHex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Uncompressed 0x04 || x || y. */
export function deriveUncompressedPubkey(priv: bigint): Uint8Array {
  const pub = scalarMul(priv);
  if (pub === null) throw new Error("invalid priv → ∞");
  const out = new Uint8Array(65);
  out[0] = 0x04;
  const coords = [pub[0], pub[1]];
  for (let j = 0; j < 2; j++) {
    const hex = coords[j]!.toString(16).padStart(64, "0");
    for (let i = 0; i < 32; i++) out[1 + j * 32 + i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * BIP340 x-only coordinate transform: lift x to point with even y.
 * Returns affine (x, y) with y even.
 */
export function liftXOnlyEvenY(x: bigint): AffinePoint {
  const xx = mod(x, SECP256K1_P);
  const rhs = mod(xx * xx * xx + SECP256K1_B, SECP256K1_P);
  // Tonelli-Shanks for p ≡ 3 (mod 4): y = rhs^((p+1)/4)
  const y = modPow(rhs, (SECP256K1_P + 1n) / 4n, SECP256K1_P);
  const yEven = y % 2n === 0n ? y : mod(SECP256K1_P - y, SECP256K1_P);
  return [xx, yEven];
}

export function modPow(base: bigint, exp: bigint, m: bigint): bigint {
  let r = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) r = mod(r * b, m);
    b = mod(b * b, m);
    e >>= 1n;
  }
  return r;
}

export function bytesToBigIntBE(bytes: Uint8Array): bigint {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) + BigInt(b);
  return v;
}

export function bigIntTo32Bytes(n: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let x = modN(n);
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

/** Human-readable curve summary for CLI / docs. */
export function secp256k1ParameterSummary(): string[] {
  return [
    "secp256k1 (Bitcoin) — SEC 2 v2 §2.4.1",
    `  p = 2²⁵⁶ − 2³² − 977 = 2²⁵⁶ − 2³² − (2⁹+2⁸+2⁷+2⁶+2⁴+1)`,
    `  n = ${SECP256K1_N.toString(16).slice(0, 18)}…`,
    `  a = 0, b = 7, h = 1`,
    `  Gx = ${SECP256K1_GX.toString(16).slice(0, 18)}…`,
    `  Gy = ${SECP256K1_GY.toString(16).slice(0, 18)}…`,
    "",
    "137 / 9 / φ map:",
    "  2⁹ — exponent in field prime tail 977 (standard SEC, not treasure-map modules)",
    "  137 — project proof-ledger coupling only; NOT in curve equation",
    "  φ — Schumann/Caduceus layers; NOT in EC arithmetic",
  ];
}
