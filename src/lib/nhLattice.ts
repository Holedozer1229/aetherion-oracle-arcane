/**
 * Non-Hermitian lattice physics — analytic, browser-native.
 *
 * Covers the SSH model with non-reciprocity, the Hatano-Nelson skin effect,
 * PT-symmetric exceptional points, and the eigenvalue braiding you get by
 * encircling an EP. Everything here has a closed form, so it runs at 60fps
 * with no linear-algebra library.
 *
 * Conventions
 *  - NH-SSH: two-band Bloch H(k) = [[0, a(k)], [b(k), 0]],
 *      a(k) = (t1 + γ/2) + t2 e^{-ik},  b(k) = (t1 - γ/2) + t2 e^{+ik}
 *    Non-reciprocity γ makes intra-cell hopping asymmetric. E±(k) = ±√(a·b).
 *  - Hatano-Nelson: one band, t_R = t + γ/2, t_L = t − γ/2.
 *      PBC: E(k) = 2t cos k + i γ sin k   (an ellipse, winding ⇒ skin effect)
 *      OBC: E_m = 2√(t_R t_L) cos(mπ/(N+1))   (real when t² > γ²/4)
 *  - PT dimer: H = [[iγ, κ],[κ, −iγ]], E± = ±√(κ² − γ²).
 */

export type Cx = { re: number; im: number };

export const cx = (re: number, im = 0): Cx => ({ re, im });
export const cAdd = (a: Cx, b: Cx): Cx => ({ re: a.re + b.re, im: a.im + b.im });
export const cMul = (a: Cx, b: Cx): Cx => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export const cAbs = (a: Cx): number => Math.hypot(a.re, a.im);

/** Principal complex square root. */
export function cSqrt(z: Cx): Cx {
  const r = cAbs(z);
  if (r === 0) return { re: 0, im: 0 };
  const re = Math.sqrt((r + z.re) / 2);
  const im = Math.sign(z.im || 1) * Math.sqrt((r - z.re) / 2);
  return { re, im };
}

// ── NH-SSH ──────────────────────────────────────────────────────────
export interface NHSSHParams {
  t1: number;
  t2: number;
  gamma: number;
}

export interface BandPoint {
  k: number;
  plus: Cx;
  minus: Cx;
}

/** Off-diagonal Bloch factors a(k), b(k) for the non-reciprocal SSH chain. */
export function nhSSHFactors(k: number, p: NHSSHParams): { a: Cx; b: Cx } {
  const a = cAdd(cx(p.t1 + p.gamma / 2), cx(p.t2 * Math.cos(k), -p.t2 * Math.sin(k)));
  const b = cAdd(cx(p.t1 - p.gamma / 2), cx(p.t2 * Math.cos(k), p.t2 * Math.sin(k)));
  return { a, b };
}

/** Complex band energies E±(k) = ±√(a·b) across the Brillouin zone. */
export function nhSSHBands(p: NHSSHParams, samples = 400): BandPoint[] {
  const out: BandPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const k = (i / samples) * 2 * Math.PI;
    const { a, b } = nhSSHFactors(k, p);
    const root = cSqrt(cMul(a, b));
    out.push({ k, plus: root, minus: { re: -root.re, im: -root.im } });
  }
  return out;
}

export type Phase =
  | "trivial-PT-unbroken"
  | "trivial-PT-broken"
  | "topological-PT-unbroken"
  | "topological-PT-broken";

/**
 * Classify an NH-SSH point. Topology is set by |t2| vs |t1| (inter- vs
 * intra-cell dominance); PT breaking by whether non-reciprocity pushes the
 * gap complex (γ/2 exceeds the smaller effective hop). EP lines sit at
 * t2 = |t1 ± γ/2|.
 */
export function nhSSHPhase(p: NHSSHParams): { phase: Phase; onEPLine: boolean } {
  const topological = Math.abs(p.t2) > Math.abs(p.t1);
  const g = Math.abs(p.gamma) / 2;
  // PT-broken when the non-reciprocity outruns the weaker intra-cell channel.
  const ptBroken = g > Math.min(Math.abs(p.t1), Math.abs(p.t2)) - 1e-9 && g > 1e-9
    ? g >= Math.abs(Math.abs(p.t1) - Math.abs(p.t2)) - 1e-9 && g <= Math.abs(p.t1) + Math.abs(p.t2) + 1e-9
    : false;
  const onEPLine =
    Math.abs(Math.abs(p.t2) - Math.abs(p.t1 + p.gamma / 2)) < 1e-3 ||
    Math.abs(Math.abs(p.t2) - Math.abs(p.t1 - p.gamma / 2)) < 1e-3;
  if (topological) return { phase: ptBroken ? "topological-PT-broken" : "topological-PT-unbroken", onEPLine };
  return { phase: ptBroken ? "trivial-PT-broken" : "trivial-PT-unbroken", onEPLine };
}

// ── Hatano-Nelson ───────────────────────────────────────────────────
export interface HNParams {
  t: number;
  gamma: number;
}

/** PBC spectrum: the ellipse E(k) = 2t cos k + i γ sin k. */
export function hatanoNelsonPBC(p: HNParams, samples = 400): Cx[] {
  const out: Cx[] = [];
  for (let i = 0; i <= samples; i++) {
    const k = (i / samples) * 2 * Math.PI;
    out.push({ re: 2 * p.t * Math.cos(k), im: p.gamma * Math.sin(k) });
  }
  return out;
}

/** OBC spectrum: real (or imaginary) line E_m = 2√(t_R t_L) cos(mπ/(N+1)). */
export function hatanoNelsonOBC(p: HNParams, N = 60): Cx[] {
  const tR = p.t + p.gamma / 2;
  const tL = p.t - p.gamma / 2;
  const prod = tR * tL;
  const amp = Math.sqrt(Math.abs(prod));
  const real = prod >= 0;
  const out: Cx[] = [];
  for (let m = 1; m <= N; m++) {
    const c = 2 * amp * Math.cos((m * Math.PI) / (N + 1));
    out.push(real ? { re: c, im: 0 } : { re: 0, im: c });
  }
  return out;
}

/**
 * Winding number of the PBC spectrum about a base energy E_b. For the
 * Hatano-Nelson ellipse this is ±1 inside (⇒ skin effect) and 0 outside.
 */
export function hnWinding(p: HNParams, base: Cx = { re: 0, im: 0 }, samples = 720): number {
  let total = 0;
  const pts = hatanoNelsonPBC(p, samples);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = { re: pts[i].re - base.re, im: pts[i].im - base.im };
    const b = { re: pts[i + 1].re - base.re, im: pts[i + 1].im - base.im };
    let d = Math.atan2(b.im, b.re) - Math.atan2(a.im, a.re);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    total += d;
  }
  return Math.round(total / (2 * Math.PI));
}

/**
 * Skin-effect envelope: normalized site weights |ψ_n|² ∝ (t_L/t_R)^n.
 * Ratio < 1 piles weight at the right edge, > 1 at the left.
 */
export function skinProfile(p: HNParams, N = 60): number[] {
  const tR = p.t + p.gamma / 2;
  const tL = p.t - p.gamma / 2;
  const ratio = tR === 0 ? 1 : Math.abs(tL / tR);
  const raw: number[] = [];
  for (let n = 0; n < N; n++) raw.push(Math.pow(ratio, n));
  const sum = raw.reduce((s, x) => s + x, 0) || 1;
  return raw.map((x) => x / sum);
}

export const skinLocalization = (p: HNParams): "right-edge" | "left-edge" | "extended" => {
  const tR = p.t + p.gamma / 2;
  const tL = p.t - p.gamma / 2;
  if (Math.abs(tR - tL) < 1e-9) return "extended";
  return Math.abs(tL) < Math.abs(tR) ? "right-edge" : "left-edge";
};

// ── PT-symmetric exceptional point ──────────────────────────────────
export interface PTResult {
  plus: Cx;
  minus: Cx;
  regime: "PT-unbroken" | "exceptional-point" | "PT-broken";
}

/** PT dimer H = [[iγ, κ],[κ, −iγ]] ⇒ E± = ±√(κ² − γ²). */
export function ptDimer(gamma: number, kappa: number): PTResult {
  const disc = kappa * kappa - gamma * gamma;
  const root = cSqrt(cx(disc));
  const regime =
    Math.abs(disc) < 1e-9 ? "exceptional-point" : disc > 0 ? "PT-unbroken" : "PT-broken";
  return { plus: root, minus: { re: -root.re, im: -root.im }, regime };
}

export interface EncirclePoint {
  theta: number;
  plus: Cx;
  minus: Cx;
}

/**
 * Encircle an EP: with a splitting ε(θ) = ρ e^{iθ}, the eigenvalues ±√ε are
 * followed by *continuous* analytic continuation, √ε = √ρ · e^{iθ/2}. This
 * tracks the Riemann sheet across the branch cut, so after one full loop
 * θ: 0 → 2π the two branches SWAP (e^{iπ} = −1) — the topological braid.
 */
export function encircleEP(rho = 1, samples = 400): EncirclePoint[] {
  const out: EncirclePoint[] = [];
  const amp = Math.sqrt(rho);
  for (let i = 0; i <= samples; i++) {
    const theta = (i / samples) * 2 * Math.PI;
    const root = { re: amp * Math.cos(theta / 2), im: amp * Math.sin(theta / 2) };
    out.push({ theta, plus: root, minus: { re: -root.re, im: -root.im } });
  }
  return out;
}

/** True if the branches have exchanged after the loop (topological braid). */
export function eigenvaluesBraided(rho = 1, samples = 400): boolean {
  const path = encircleEP(rho, samples);
  const start = path[0].plus;
  const end = path[path.length - 1].plus;
  // After 2π the "plus" branch lands on the starting "minus" branch.
  return Math.hypot(end.re + start.re, end.im + start.im) < 1e-6;
}
