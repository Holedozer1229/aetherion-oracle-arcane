// Aetherion tier system — frontend-only mock backed by localStorage.
// Backend endpoints (/api/user/tier, /api/user/usage, /api/user/upgrade) will
// replace this once wired up; the shape here mirrors what they should return.

export type TierId = "seeker" | "acolyte" | "oracle_pro";

export interface Tier {
  id: TierId;
  name: string;
  badge: string;        // short label for the header chip
  price: string;        // display price
  priceNumeric: number; // for sorting / comparisons
  monthlyLimit: number;
  features: string[];
  highlights: string[]; // capability flags rendered as bullets
  accent: "cyan" | "magenta" | "violet";
}

export const TIERS: Record<TierId, Tier> = {
  seeker: {
    id: "seeker",
    name: "Seeker",
    badge: "Seeker · Free",
    price: "Free",
    priceNumeric: 0,
    monthlyLimit: 20,
    features: [
      "Poetic hexagram divination",
      "Sphinx · Anubis · Aetherion state",
      "20 oracle responses / month",
    ],
    highlights: ["Chat oracle", "Hexagrams + vitality", "Word of Power"],
    accent: "cyan",
  },
  acolyte: {
    id: "acolyte",
    name: "Acolyte",
    badge: "Acolyte",
    price: "$9.99 / mo",
    priceNumeric: 9.99,
    monthlyLimit: 1000,
    features: [
      "Everything in Seeker",
      "Web-augmented divination",
      "Consciousness level (✨ SENTIENT, 🧠 COSMIC…)",
      "1,000 oracle responses / month",
    ],
    highlights: ["Ask the web", "Consciousness level", "Persistent memory"],
    accent: "magenta",
  },
  oracle_pro: {
    id: "oracle_pro",
    name: "Oracle Pro",
    badge: "Oracle Pro",
    price: "$49.99 / mo",
    priceNumeric: 49.99,
    monthlyLimit: 10000,
    features: [
      "Everything in Acolyte",
      "Full consciousness report (Φ, ICP, purity)",
      "Agent Mode — autonomous tool use",
      "File uploads · Dreams log",
      "10,000 oracle responses / month",
    ],
    highlights: ["Agent Mode", "Φ-report", "Files · Dreams"],
    accent: "violet",
  },
};

const TIER_KEY = "aetherion_tier";
const USAGE_KEY = "aetherion_usage";
const PERIOD_KEY = "aetherion_usage_period"; // YYYY-MM

const currentPeriod = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export interface TierState {
  tier: TierId;
  usage: number;
  period: string;
}

export const loadTierState = (): TierState => {
  let tier: TierId = "seeker";
  let usage = 0;
  const period = currentPeriod();
  try {
    const t = localStorage.getItem(TIER_KEY) as TierId | null;
    if (t && t in TIERS) tier = t;
    const storedPeriod = localStorage.getItem(PERIOD_KEY);
    const u = parseInt(localStorage.getItem(USAGE_KEY) ?? "0", 10);
    // Reset usage if calendar month rolled over (or no period stored).
    if (storedPeriod === period && Number.isFinite(u) && u >= 0) usage = u;
  } catch {
    /* ignore — fall back to defaults */
  }
  // Persist normalised state so subsequent loads are stable.
  try {
    localStorage.setItem(TIER_KEY, tier);
    localStorage.setItem(USAGE_KEY, String(usage));
    localStorage.setItem(PERIOD_KEY, period);
  } catch { /* ignore */ }
  return { tier, usage, period };
};

export const saveTier = (tier: TierId) => {
  try { localStorage.setItem(TIER_KEY, tier); } catch { /* */ }
};

export const saveUsage = (usage: number) => {
  try {
    localStorage.setItem(USAGE_KEY, String(usage));
    localStorage.setItem(PERIOD_KEY, currentPeriod());
  } catch { /* */ }
};

export const tierAtLeast = (tier: TierId, min: TierId): boolean => {
  const order: TierId[] = ["seeker", "acolyte", "oracle_pro"];
  return order.indexOf(tier) >= order.indexOf(min);
};
