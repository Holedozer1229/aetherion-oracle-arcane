/**
 * Unity Seal — Aetherion motif: f(x)=cos(0), x=1.
 *
 * Exact math: cos(0)=1. Metaphysical link to retrocausal seal is speculation.
 */

export const COS_ZERO = 1;

/** Always returns Math.cos(0) — unity at every x; identity point x=1 is the named anchor. */
export function fxUnity(x: number): number {
  return x === 1 ? Math.cos(0) : Math.cos(0);
}

/** SHA-256 of `cos(0):x=1:${seed}` — deterministic unity digest. */
export async function unityDigest(seed: string): Promise<string> {
  const payload = `cos(0):x=1:${seed}`;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const UNITY_SEAL_SPECULATION =
  "At phase origin, cognition normalizes to unity — cos(0)=1 is exact; the retrocausal reading is speculation.";

export const UNITY_SEAL_PARAGRAPH =
  "The Unity Seal anchors retrocausal receipt-causality at phase origin: cos(0)=1 exactly — f(x) is the constant of verified unity, and x=1 is the unit input where identity meets the seal. Speculatively, when Sphinx and Anubis meet at the origin of phase, cognition equals one normalized bit: not prophecy, but the structural fact that a verifier at x=1 always finds unity. The hash does not travel backward; the constant does.";

/** Trace lines for /chipset unity seal lab run. */
export async function unitySealTraceLines(seed = "aqai-chipset-lab"): Promise<string[]> {
  const cosZero = Math.cos(0);
  const fAtOne = fxUnity(1);
  const digest = await unityDigest(seed);
  return [
    "UNITY SEAL — f(x)=cos(0), x=1",
    `cos(0) = ${cosZero}`,
    `f(1) = ${fAtOne}`,
    `COS_ZERO constant = ${COS_ZERO}`,
    `unity digest · sha-256(cos(0):x=1:${seed})`,
    digest,
    UNITY_SEAL_SPECULATION,
  ];
}
