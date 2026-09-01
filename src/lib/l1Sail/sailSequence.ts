/**
 * L1 Sail & Deploy — week-long launch sequence state machine.
 * Sail button advances checklist locally; no fake deploy success.
 */

import { keccak256, stringToHex, type Hex } from "viem";

export const SAIL_SEQUENCE_DAYS = 7;
export const SAIL_STORAGE_KEY = "aetherion.l1-sail.sequence";

export type SailDayId =
  | "day1-genesis"
  | "day2-uruu-sync"
  | "day3-ghostbridge"
  | "day4-quantum-faucet"
  | "day5-create2-prep"
  | "day6-bridge-checklist"
  | "day7-sail-launch";

export type SailDay = {
  id: SailDayId;
  day: number;
  title: string;
  summary: string;
  href?: string;
  command?: string;
};

export const SAIL_LAUNCH_SEQUENCE: SailDay[] = [
  {
    id: "day1-genesis",
    day: 1,
    title: "Genesis attestation audit",
    summary: "Verify EIP-7949 Bitcoin attestation, CREATE2 salt, and Tetra bind. No sweep of 1A1zP1…",
    href: "/l1-sail?tab=genesis",
    command: "npm run excal:create2",
  },
  {
    id: "day2-uruu-sync",
    day: 2,
    title: "URUU quantum lattice sync",
    summary: "Cross-link zkSync URUU, fair lattice, and /airdrop positioning — wrapper-only, no free claim.",
    href: "/airdrop",
    command: "npm run wrap:live",
  },
  {
    id: "day3-ghostbridge",
    day: 3,
    title: "GhostBridge dry-run",
    summary: "Exercise 0.3058% ghost tax lock simulator. Local commitment hash only.",
    href: "/l1-sail?tab=ghostbridge",
  },
  {
    id: "day4-quantum-faucet",
    day: 4,
    title: "Quantum faucet calibration",
    summary: "16-voice probabilistic dry-run. Optional Ghost Winter 29× weight mode.",
    href: "/l1-sail?tab=quantum",
  },
  {
    id: "day5-create2-prep",
    day: 5,
    title: "CREATE2 berth prep",
    summary: "Predict empty berth, verify operator gas. FAIL_CLOSED without L1 ETH.",
    href: "/live-ledger",
    command: "npm run sail:l1",
  },
  {
    id: "day6-bridge-checklist",
    day: 6,
    title: "Bridge deploy checklist",
    summary: "ChronoLoan rails, booty bridge, genesis loan — honest blockers only.",
    href: "/bridge/booty",
    command: "npm run bridge:booty",
  },
  {
    id: "day7-sail-launch",
    day: 7,
    title: "Sail launch phase",
    summary: "Advance local launch artifact. Does not broadcast CREATE2 or claim fake success.",
    href: "/genesis-loan",
    command: "L1_SAIL_LIVE=1 npm run sail:l1",
  },
];

export type SailSequenceState = {
  startedAt: string;
  updatedAt: string;
  currentDay: number;
  completedDays: SailDayId[];
  sailCount: number;
  artifact: Hex;
  phase: "idle" | "in-progress" | "complete";
  honesty: {
    localOnly: true;
    noFakeBroadcast: true;
    note: string;
  };
};

export function sailArtifact(input: {
  completedDays: SailDayId[];
  sailCount: number;
  startedAt: string;
}): Hex {
  const payload = [
    "l1-sail-artifact-v1",
    input.startedAt,
    input.completedDays.join(","),
    String(input.sailCount),
  ].join("|");
  return keccak256(stringToHex(payload));
}

export function initialSailSequence(): SailSequenceState {
  const now = new Date().toISOString();
  return {
    startedAt: now,
    updatedAt: now,
    currentDay: 0,
    completedDays: [],
    sailCount: 0,
    artifact: sailArtifact({ completedDays: [], sailCount: 0, startedAt: now }),
    phase: "idle",
    honesty: {
      localOnly: true,
      noFakeBroadcast: true,
      note: "Sail button advances checklist only — not an on-chain deploy confirmation.",
    },
  };
}

export function dayByNumber(day: number): SailDay | undefined {
  return SAIL_LAUNCH_SEQUENCE.find((d) => d.day === day);
}

export function nextIncompleteDay(completed: SailDayId[]): SailDay | undefined {
  for (const d of SAIL_LAUNCH_SEQUENCE) {
    if (!completed.includes(d.id)) return d;
  }
  return undefined;
}

/** Advance one day on Sail — returns new state. Does not fake deploy. */
export function advanceSailSequence(state: SailSequenceState): SailSequenceState {
  const next = nextIncompleteDay(state.completedDays);
  const now = new Date().toISOString();
  if (!next) {
    return {
      ...state,
      updatedAt: now,
      sailCount: state.sailCount + 1,
      phase: "complete",
      artifact: sailArtifact({
        completedDays: state.completedDays,
        sailCount: state.sailCount + 1,
        startedAt: state.startedAt,
      }),
    };
  }
  const completedDays = [...state.completedDays, next.id];
  const allDone = completedDays.length >= SAIL_SEQUENCE_DAYS;
  return {
    ...state,
    updatedAt: now,
    currentDay: next.day,
    completedDays,
    sailCount: state.sailCount + 1,
    phase: allDone ? "complete" : "in-progress",
    artifact: sailArtifact({
      completedDays,
      sailCount: state.sailCount + 1,
      startedAt: state.startedAt,
    }),
  };
}

export function loadSailSequence(): SailSequenceState {
  if (typeof localStorage === "undefined") return initialSailSequence();
  try {
    const raw = localStorage.getItem(SAIL_STORAGE_KEY);
    if (!raw) return initialSailSequence();
    const parsed = JSON.parse(raw) as SailSequenceState;
    if (!parsed.completedDays || !Array.isArray(parsed.completedDays)) return initialSailSequence();
    return parsed;
  } catch {
    return initialSailSequence();
  }
}

export function saveSailSequence(state: SailSequenceState): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(SAIL_STORAGE_KEY, JSON.stringify(state));
}

export function resetSailSequence(): SailSequenceState {
  const fresh = initialSailSequence();
  saveSailSequence(fresh);
  return fresh;
}

export function isDayComplete(state: SailSequenceState, dayId: SailDayId): boolean {
  return state.completedDays.includes(dayId);
}
