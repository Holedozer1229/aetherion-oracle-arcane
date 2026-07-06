// Device/browser-scoped EMF baseline storage.
//
// Baselines are only meaningful for the exact sensor that captured them —
// switching phones (or even browsers on the same device) yields a different
// magnetometer offset. We namespace the localStorage keys by a stable
// per-browser device ID so changing devices doesn't reuse a stale baseline.

const DEVICE_ID_KEY = "aetherion.deviceId";
const BASELINE_PREFIX = "aetherion.emf.baseline";
const BASELINE_TS_PREFIX = "aetherion.emf.baselineTs";
// Legacy (un-scoped) keys — migrated once on read.
const LEGACY_BASELINE = "aetherion.emf.baseline";
const LEGACY_BASELINE_TS = "aetherion.emf.baselineTs";

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = (crypto?.randomUUID?.() ?? `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return "ephemeral";
  }
}

function keys(deviceId: string) {
  return {
    baseline: `${BASELINE_PREFIX}.${deviceId}`,
    baselineTs: `${BASELINE_TS_PREFIX}.${deviceId}`,
  };
}

export interface BaselineRecord {
  value: number;
  ts: number;
  deviceId: string;
}

export function loadBaseline(): BaselineRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const deviceId = getDeviceId();
    const k = keys(deviceId);
    let raw = localStorage.getItem(k.baseline);
    let rawTs = localStorage.getItem(k.baselineTs);

    // Migrate a pre-scoped baseline to the current device once.
    if (raw === null) {
      const legacy = localStorage.getItem(LEGACY_BASELINE);
      const legacyTs = localStorage.getItem(LEGACY_BASELINE_TS);
      if (legacy !== null && legacy !== k.baseline /* not our namespaced key */) {
        localStorage.setItem(k.baseline, legacy);
        if (legacyTs !== null) localStorage.setItem(k.baselineTs, legacyTs);
        localStorage.removeItem(LEGACY_BASELINE);
        localStorage.removeItem(LEGACY_BASELINE_TS);
        raw = legacy;
        rawTs = legacyTs;
      }
    }

    if (raw === null) return null;
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) return null;
    const ts = rawTs ? parseInt(rawTs, 10) : 0;
    return { value, ts: Number.isFinite(ts) ? ts : 0, deviceId };
  } catch {
    return null;
  }
}

export function saveBaseline(value: number, ts: number = Date.now()): BaselineRecord {
  const deviceId = getDeviceId();
  const k = keys(deviceId);
  try {
    localStorage.setItem(k.baseline, String(value));
    localStorage.setItem(k.baselineTs, String(ts));
  } catch { /* storage blocked or private mode */ }
  return { value, ts, deviceId };
}

export function clearBaseline(): void {
  const deviceId = getDeviceId();
  const k = keys(deviceId);
  try {
    localStorage.removeItem(k.baseline);
    localStorage.removeItem(k.baselineTs);
  } catch { /* storage blocked or private mode */ }
}
