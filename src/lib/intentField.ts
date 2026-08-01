// Live "intent field" instrumentation used in /chat.
// - Streams the device magnetometer (µT) when available (Chrome/Edge on Android).
// - Runs a Schumann-resonance reference clock at 7.83 Hz on the client.
// - Accumulates the geometric (Berry) phase γ = -½·Ω of the normalized
//   B-vector trajectory on the Bloch sphere, using the signed solid angle
//   of consecutive spherical triangles (Van Oosterom-Strackee formula).
// - Reports "coherence" — how phase-locked field rotation is with the
//   Schumann clock over a rolling window.
//
// When the magnetometer is unavailable we fall back to a smooth stochastic
// walk so the visualization keeps working, and mark `simulated: true` so the
// UI can show it honestly.

import { useCallback, useEffect, useRef, useState } from "react";
import { loadBaseline } from "@/lib/emfBaseline";
import { computePhi, matrixFromSeries, confidenceLabel, GOLDILOCKS_MIN } from "@/lib/phiEngine";

export const SCHUMANN_HZ = 7.83;
const SAMPLE_HZ = 20;
const WINDOW = 128; // samples used for coherence

type Vec3 = { x: number; y: number; z: number };
type SensorLike = {
  x: number | null; y: number | null; z: number | null;
  start: () => void; stop: () => void;
  addEventListener: (t: string, cb: () => void) => void;
};
type MagnetometerCtor = new (opts?: { frequency?: number; referenceFrame?: string }) => SensorLike;

export interface IntentField {
  running: boolean;
  simulated: boolean;
  supported: boolean;
  magnitude: number;      // µT
  vector: Vec3 | null;    // raw (or simulated) reading
  schumannPhase: number;  // radians in [0, 2π)
  berryPhase: number;     // wrapped γ in (-π, π]
  coherence: number;      // 0..1
  peakMagnitude: number;
  history: number[];      // rolling |B|
  start: () => Promise<void>;
  stop: () => void;
  reset: () => void;
  snapshot: () => string; // compact string for LLM context
}

function norm(v: Vec3): Vec3 | null {
  const m = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  if (!Number.isFinite(m) || m < 1e-6) return null;
  return { x: v.x / m, y: v.y / m, z: v.z / m };
}
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

// Signed solid angle of the spherical triangle (n, u, v), unit vectors.
// Van Oosterom-Strackee: tan(Ω/2) = (n · (u × v)) / (1 + n·u + u·v + v·n)
function solidAngle(n: Vec3, u: Vec3, v: Vec3): number {
  const numer = dot(n, cross(u, v));
  const denom = 1 + dot(n, u) + dot(u, v) + dot(v, n);
  return 2 * Math.atan2(numer, denom);
}

const NORTH: Vec3 = { x: 0, y: 0, z: 1 };

function wrapPi(a: number): number {
  const t = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  return t - Math.PI;
}

export function useIntentField(): IntentField {
  const [supported, setSupported] = useState(false);
  const [running, setRunning] = useState(false);
  const [simulated, setSimulated] = useState(false);
  const [vector, setVector] = useState<Vec3 | null>(null);
  const [magnitude, setMagnitude] = useState(0);
  const [peakMagnitude, setPeakMagnitude] = useState(0);
  const [schumannPhase, setSchumannPhase] = useState(0);
  const [berryPhase, setBerryPhase] = useState(0);
  const [coherence, setCoherence] = useState(0);
  const [history, setHistory] = useState<number[]>([]);

  const stateRef = useRef({
    sensor: null as SensorLike | null,
    lastUnit: null as Vec3 | null,
    berryAccum: 0,
    // Rolling window of (ΔΩ, schumannPhase) for coherence.
    ring: [] as { dOmega: number; sPhase: number }[],
    startedAt: 0,
    simTimer: null as number | null,
    sampleTimer: null as number | null,
    simVec: { x: 30, y: 0, z: 30 } as Vec3,
  });

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "Magnetometer" in window);
  }, []);

  const ingestSample = useCallback((raw: Vec3) => {
    const s = stateRef.current;
    const mag = Math.sqrt(raw.x * raw.x + raw.y * raw.y + raw.z * raw.z);
    setVector(raw);
    setMagnitude(mag);
    setPeakMagnitude((p) => (mag > p ? mag : p));
    setHistory((h) => {
      const next = h.length >= WINDOW ? h.slice(1) : h.slice();
      next.push(mag);
      return next;
    });

    // Schumann clock.
    const t = (performance.now() - s.startedAt) / 1000;
    const sPhase = (2 * Math.PI * SCHUMANN_HZ * t) % (2 * Math.PI);
    setSchumannPhase(sPhase);

    // Berry phase increment on the Bloch sphere.
    const u = norm(raw);
    if (u) {
      if (s.lastUnit) {
        const dOmega = solidAngle(NORTH, s.lastUnit, u);
        s.berryAccum += -0.5 * dOmega; // γ = -½ Ω for spin-½ coupling
        setBerryPhase(wrapPi(s.berryAccum));

        // Coherence: how strongly ΔΩ increments phase-lock to Schumann.
        s.ring.push({ dOmega, sPhase });
        if (s.ring.length > WINDOW) s.ring.shift();
        let sumRe = 0, sumIm = 0, sumAbs = 0;
        for (const r of s.ring) {
          const w = Math.abs(r.dOmega);
          sumRe += w * Math.cos(r.sPhase);
          sumIm += w * Math.sin(r.sPhase);
          sumAbs += w;
        }
        const c = sumAbs > 1e-9 ? Math.sqrt(sumRe * sumRe + sumIm * sumIm) / sumAbs : 0;
        setCoherence(Math.min(1, c));
      }
      s.lastUnit = u;
    }
  }, []);

  const start = useCallback(async () => {
    if (running) return;
    const s = stateRef.current;
    s.startedAt = performance.now();
    s.lastUnit = null;
    s.berryAccum = 0;
    s.ring = [];

    // Try real magnetometer first.
    const Ctor = (window as unknown as { Magnetometer?: MagnetometerCtor }).Magnetometer;
    if (Ctor) {
      try {
        const sensor = new Ctor({ frequency: SAMPLE_HZ, referenceFrame: "device" });
        sensor.addEventListener("reading", () => {
          ingestSample({ x: sensor.x ?? 0, y: sensor.y ?? 0, z: sensor.z ?? 0 });
        });
        sensor.start();
        s.sensor = sensor;
        setSimulated(false);
        setRunning(true);
        return;
      } catch {
        // fall through to simulation
      }
    }

    // Fallback: gentle stochastic walk around Earth-field magnitude (~45 µT).
    setSimulated(true);
    s.sampleTimer = window.setInterval(() => {
      const rand = () => (Math.random() - 0.5) * 3;
      s.simVec = {
        x: s.simVec.x * 0.98 + rand(),
        y: s.simVec.y * 0.98 + rand(),
        z: s.simVec.z * 0.98 + rand(),
      };
      const cur = s.simVec;
      const m = Math.sqrt(cur.x * cur.x + cur.y * cur.y + cur.z * cur.z);
      // Renormalize toward ~45 µT so the display stays plausible.
      const scale = m > 0 ? 45 / m : 1;
      const scaled = { x: cur.x * scale, y: cur.y * scale, z: cur.z * scale };
      s.simVec = scaled;
      ingestSample(scaled);
    }, 1000 / SAMPLE_HZ);
    setRunning(true);
  }, [running, ingestSample]);

  const stop = useCallback(() => {
    const s = stateRef.current;
    if (s.sensor) { try { s.sensor.stop(); } catch { /* noop */ } s.sensor = null; }
    if (s.sampleTimer !== null) { window.clearInterval(s.sampleTimer); s.sampleTimer = null; }
    if (s.simTimer !== null) { window.clearInterval(s.simTimer); s.simTimer = null; }
    setRunning(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const reset = useCallback(() => {
    const s = stateRef.current;
    s.berryAccum = 0;
    s.lastUnit = null;
    s.ring = [];
    setBerryPhase(0);
    setCoherence(0);
    setPeakMagnitude(0);
    setHistory([]);
  }, []);

  const snapshot = useCallback(() => {
    const tag = simulated ? "simulated" : "live";
    const confidence = coherence >= 0.75 ? "high" : coherence >= 0.40 ? "moderate" : "low";
    const parts = [
      `magnitude=${magnitude.toFixed(2)} µT`,
      `schumann_phase=${(schumannPhase / Math.PI).toFixed(2)}π rad`,
      `berry_phase=${berryPhase.toFixed(2)} rad`,
      `coherence=${coherence.toFixed(2)} [${confidence} confidence]`,
    ];
    // IIT v7 structure metric over the rolling |B| series — Φ_nab is the
    // classical ergotropy density of the field's transition matrix. The
    // 0.12–0.18 "Goldilocks" band marks maximal structural coherence.
    if (history.length >= 16) {
      const phi = computePhi(matrixFromSeries(history, 7), 7);
      parts.push(
        `phi_nab=${phi.nab.toFixed(4)} [${phi.inGoldilocks ? "goldilocks" : phi.nab < GOLDILOCKS_MIN ? "over-regular" : "chaotic"}]`,
        `phi_total=${phi.total.toFixed(3)}`,
        `structural_coherence=${phi.coherence.toFixed(2)} [${confidenceLabel(phi.coherence)} confidence]`,
      );
    }
    // Only meaningful for live sensor data — a simulated field has no true
    // calibration reference. Include when the user has captured one for this
    // device so Aetherion can factor in the deviation from ambient.
    if (!simulated) {
      const rec = loadBaseline();
      if (rec) {
        const delta = magnitude - rec.value;
        parts.push(
          `baseline=${rec.value.toFixed(2)} µT`,
          `delta=${delta >= 0 ? "+" : ""}${delta.toFixed(2)} µT`,
        );
      }
    }
    return `field(${tag}): ${parts.join(" · ")}`;
  }, [simulated, magnitude, schumannPhase, berryPhase, coherence, history]);

  return {
    running, simulated, supported,
    magnitude, vector, schumannPhase, berryPhase, coherence, peakMagnitude, history,
    start, stop, reset, snapshot,
  };
}
