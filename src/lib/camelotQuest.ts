/**
 * Camelot Fair daily quest streak — local progress toward loot multipliers.
 * Completing lattice acts marks districts; streak resets at UTC midnight.
 */

const STORE_KEY = "camelot.quest.v1";

export type QuestDistrictId =
  | "divination"
  | "round_table"
  | "forge"
  | "merchant"
  | "bridge"
  | "founder";

export type QuestState = {
  day: string;
  completed: QuestDistrictId[];
  streakDays: number;
  lastCompletedDay: string | null;
};

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function read(): QuestState {
  const day = utcDay();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { day, completed: [], streakDays: 0, lastCompletedDay: null };
    const parsed = JSON.parse(raw) as QuestState;
    if (parsed.day !== day) {
      const yesterday = new Date();
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      const yDay = yesterday.toISOString().slice(0, 10);
      const streakDays =
        parsed.lastCompletedDay === yDay && parsed.completed.length > 0
          ? parsed.streakDays + 1
          : parsed.completed.length > 0
            ? 1
            : 0;
      return { day, completed: [], streakDays, lastCompletedDay: parsed.lastCompletedDay };
    }
    return parsed;
  } catch {
    return { day, completed: [], streakDays: 0, lastCompletedDay: null };
  }
}

function write(state: QuestState): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* noop */
  }
}

export function getQuestState(): QuestState {
  return read();
}

/** Mark a fair district complete for today (idempotent). */
export function completeQuestDistrict(id: QuestDistrictId): QuestState {
  const state = read();
  if (state.completed.includes(id)) return state;
  const completed = [...state.completed, id];
  const next: QuestState = {
    ...state,
    completed,
    lastCompletedDay: state.day,
  };
  write(next);
  return next;
}

/** Loot multiplier for referral copy / UI flair (1.0 – 2.0). */
export function lootMultiplier(streakDays: number, completedToday: number): number {
  const streakBoost = Math.min(streakDays, 10) * 0.05;
  const dailyBoost = Math.min(completedToday, 6) * 0.05;
  return Math.round((1 + streakBoost + dailyBoost) * 100) / 100;
}

export const QUEST_DISTRICT_META: Record<
  QuestDistrictId,
  { label: string; href: string; token: string }
> = {
  divination: { label: "Divination Tent", href: "/tarot", token: "ATART" },
  round_table: { label: "Round Table", href: "/mining", token: "EXCALIBUR" },
  forge: { label: "Forge Anvil", href: "/exs", token: "EXS" },
  merchant: { label: "Merchant Row", href: "/buy/uruu", token: "URUU" },
  bridge: { label: "Bridge Gate", href: "/bridge?mode=faucet-lab", token: "SphinxOS" },
  founder: { label: "Founder Pavilion", href: "/airdrop", token: "AETX" },
};
