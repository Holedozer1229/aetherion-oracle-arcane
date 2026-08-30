/**
 * Schumann Caduceus — temporal displacement for the reflection engine.
 *
 * The Schumann modes are real, periodic functions of time, so the staff can
 * compute their exact phase at any instant — past or future — and fold that
 * phase into the twin-staff seeds. Same (word, moment) → same reading, always.
 * Displacement moves the seed, not causality: no information arrives from the
 * future and nothing rewrites the past.
 *
 * Live feed honesty: Schumann amplitude spectrograms are published as images
 * (Tomsk, HeartMath), not open JSON. The live excitation proxy here is NOAA's
 * planetary K-index (CORS-open, read-only). Mode frequencies are canonical.
 */

import { reflect, type Reflection } from "./quantumCaduceus";

/** Canonical Earth–ionosphere cavity modes (Hz). */
export const SCHUMANN_MODES_HZ = [7.83, 14.3, 20.8, 27.3, 33.8] as const;

export const PHI = (1 + Math.sqrt(5)) / 2;

/** Time Machine OS φ-drive: fundamental/φ² · fundamental · fundamental×φ². */
export const PHI_DRIVE_HZ = [
  Number((7.83 / (PHI * PHI)).toFixed(3)),
  7.83,
  Number((7.83 * PHI * PHI).toFixed(3)),
] as const;

/** Bitcoin block 0: 2009-01-03 18:15:05 UTC — the default displacement target. */
export const BITCOIN_GENESIS_EPOCH_MS = Date.UTC(2009, 0, 3, 18, 15, 5);

export const TEMPORAL_HONESTY =
  "Temporal displacement moves the seed, not causality. The staff reads any moment, past or future, deterministically, because the Schumann modes are periodic functions of time. It does not retrieve information from the future and does not rewrite the past.";

export const SCHUMANN_FEED_HONESTY =
  "Schumann amplitude spectrograms have no open JSON API; the live excitation proxy is NOAA's planetary K-index. The mode frequencies themselves are canonical physics.";

export const NOAA_KP_API =
  "https://services.swpc.noaa.gov/json/planetary_k_index_1m.json";

/** Phase (radians, [0, 2π)) of each Schumann mode at the given instant. */
export function schumannPhases(epochMs = BITCOIN_GENESIS_EPOCH_MS): number[] {
  const t = epochMs / 1000;
  return SCHUMANN_MODES_HZ.map((f) => {
    const cycles = f * t;
    return (cycles - Math.floor(cycles)) * 2 * Math.PI;
  });
}

export type TemporalReading = {
  kind: "temporal-displacement";
  word: string;
  epochMs: number;
  iso: string;
  displacedFromGenesisDays: number;
  schumann: {
    modesHz: readonly number[];
    phiDriveHz: readonly number[];
    phases: number[];
  };
  reading: Reflection;
  honesty: {
    seedNotCausality: true;
    note: typeof TEMPORAL_HONESTY;
    feedNote: typeof SCHUMANN_FEED_HONESTY;
  };
};

/** Reflect a word as of any moment — the Schumann phases at that instant seed the staves. */
export function reflectAt(
  word: string,
  epochMs = BITCOIN_GENESIS_EPOCH_MS,
): TemporalReading {
  const phases = schumannPhases(epochMs);
  const phaseKey = phases.map((p) => p.toFixed(6)).join(",");
  const reading = reflect(word, `schumann:${phaseKey}`, `epoch:${epochMs}`);
  return {
    kind: "temporal-displacement",
    word,
    epochMs,
    iso: new Date(epochMs).toISOString(),
    displacedFromGenesisDays: Number(
      ((epochMs - BITCOIN_GENESIS_EPOCH_MS) / 86_400_000).toFixed(2),
    ),
    schumann: {
      modesHz: SCHUMANN_MODES_HZ,
      phiDriveHz: PHI_DRIVE_HZ,
      phases,
    },
    reading,
    honesty: {
      seedNotCausality: true,
      note: TEMPORAL_HONESTY,
      feedNote: SCHUMANN_FEED_HONESTY,
    },
  };
}

export type GeomagneticKp = { kp: number; timeTag: string };

/** Live NOAA planetary K-index probe. Returns null on any failure — fail-closed. */
export async function fetchGeomagneticKp(): Promise<GeomagneticKp | null> {
  try {
    const res = await fetch(NOAA_KP_API);
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      time_tag?: string;
      kp_index?: number;
      estimated_kp?: number;
    }>;
    const last = rows[rows.length - 1];
    const kp = last?.estimated_kp ?? last?.kp_index;
    if (typeof kp !== "number" || !Number.isFinite(kp)) return null;
    return { kp: Number(kp.toFixed(2)), timeTag: last?.time_tag ?? "" };
  } catch {
    return null;
  }
}
