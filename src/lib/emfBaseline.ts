// Device/browser-scoped EMF baseline history.
//
// Baselines are only meaningful for the exact sensor that captured them —
// switching phones (or even browsers on the same device) yields a different
// magnetometer offset. We namespace localStorage by a stable per-browser
// device ID so changing devices doesn't reuse a stale baseline.
//
// We keep the last N captures per device and let the user pick which one is
// "active" for the Δ|B| readout and outgoing snapshot.

const DEVICE_ID_KEY = "aetherion.deviceId";
const BASELINES_PREFIX = "aetherion.emf.baselines";        // history array
const ACTIVE_PREFIX = "aetherion.emf.activeBaseline";      // active id
const ATTACH_PREFIX = "aetherion.emf.attachField";         // attach switch (per device)
// Legacy (pre-history) keys — migrated once on read.
const LEGACY_BASELINE = "aetherion.emf.baseline";
const LEGACY_BASELINE_TS = "aetherion.emf.baselineTs";
const LEGACY_ATTACH = "aetherion.attachField";

export const MAX_BASELINES = 8;

export interface BaselineRecord {
  id: string;
  value: number;   // µT
  ts: number;      // epoch ms
}

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = crypto?.randomUUID?.() ?? `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return "ephemeral";
  }
}

function keys(deviceId: string) {
  return {
    list: `${BASELINES_PREFIX}.${deviceId}`,
    active: `${ACTIVE_PREFIX}.${deviceId}`,
    attach: `${ATTACH_PREFIX}.${deviceId}`,
  };
}

/** Per-device attach-snapshot-to-Aetherion preference. Falls back to a legacy
 *  global key once so users who toggled the switch before this scoping keep
 *  their choice on their current device. */
export function getAttachPref(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const k = keys(getDeviceId());
    const scoped = localStorage.getItem(k.attach);
    if (scoped !== null) return scoped === "1";
    const legacy = localStorage.getItem(LEGACY_ATTACH);
    if (legacy !== null) {
      localStorage.setItem(k.attach, legacy);
      localStorage.removeItem(LEGACY_ATTACH);
      return legacy === "1";
    }
    return false;
  } catch {
    return false;
  }
}

export function setAttachPref(value: boolean): void {
  try {
    const k = keys(getDeviceId());
    localStorage.setItem(k.attach, value ? "1" : "0");
  } catch { /* storage blocked */ }
}

function newId(): string {
  return crypto?.randomUUID?.() ?? `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function migrateLegacy(deviceId: string): BaselineRecord[] | null {
  try {
    const legacy = localStorage.getItem(LEGACY_BASELINE);
    if (legacy === null) return null;
    const value = parseFloat(legacy);
    if (!Number.isFinite(value)) return null;
    const tsRaw = localStorage.getItem(LEGACY_BASELINE_TS);
    const ts = tsRaw ? parseInt(tsRaw, 10) : Date.now();
    const rec: BaselineRecord = { id: newId(), value, ts: Number.isFinite(ts) ? ts : Date.now() };
    const list = [rec];
    const k = keys(deviceId);
    localStorage.setItem(k.list, JSON.stringify(list));
    localStorage.setItem(k.active, rec.id);
    localStorage.removeItem(LEGACY_BASELINE);
    localStorage.removeItem(LEGACY_BASELINE_TS);
    return list;
  } catch {
    return null;
  }
}

export function listBaselines(): BaselineRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const deviceId = getDeviceId();
    const k = keys(deviceId);
    const raw = localStorage.getItem(k.list);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (r): r is BaselineRecord =>
            !!r && typeof r === "object" &&
            typeof (r as BaselineRecord).id === "string" &&
            Number.isFinite((r as BaselineRecord).value) &&
            Number.isFinite((r as BaselineRecord).ts),
        );
      }
    }
    return migrateLegacy(deviceId) ?? [];
  } catch {
    return [];
  }
}

export function getActiveBaselineId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const k = keys(getDeviceId());
    return localStorage.getItem(k.active);
  } catch {
    return null;
  }
}

export function setActiveBaselineId(id: string | null): void {
  try {
    const k = keys(getDeviceId());
    if (id) localStorage.setItem(k.active, id);
    else localStorage.removeItem(k.active);
  } catch { /* storage blocked */ }
}

/** Returns the active baseline, or the most recent capture if none is set. */
export function loadBaseline(): (BaselineRecord & { deviceId: string }) | null {
  const list = listBaselines();
  if (list.length === 0) return null;
  const activeId = getActiveBaselineId();
  const active = (activeId && list.find((r) => r.id === activeId)) || list[0];
  return { ...active, deviceId: getDeviceId() };
}

/** Prepend a new capture, trim to MAX_BASELINES, mark it active. */
export function addBaseline(value: number, ts: number = Date.now()): BaselineRecord {
  const rec: BaselineRecord = { id: newId(), value, ts };
  const list = [rec, ...listBaselines()].slice(0, MAX_BASELINES);
  try {
    const k = keys(getDeviceId());
    localStorage.setItem(k.list, JSON.stringify(list));
    localStorage.setItem(k.active, rec.id);
  } catch { /* storage blocked */ }
  return rec;
}

export function removeBaseline(id: string): void {
  const list = listBaselines().filter((r) => r.id !== id);
  try {
    const k = keys(getDeviceId());
    localStorage.setItem(k.list, JSON.stringify(list));
    const activeId = getActiveBaselineId();
    if (activeId === id) {
      if (list[0]) localStorage.setItem(k.active, list[0].id);
      else localStorage.removeItem(k.active);
    }
  } catch { /* storage blocked */ }
}

export function clearBaselines(): void {
  try {
    const k = keys(getDeviceId());
    localStorage.removeItem(k.list);
    localStorage.removeItem(k.active);
  } catch { /* storage blocked */ }
}
