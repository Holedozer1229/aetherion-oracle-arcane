/**
 * War Chest / Bounty share rails — viral links into the Excalibur lattice.
 */

import { SITE_ORIGIN } from "@/lib/site";

const SITE = SITE_ORIGIN.replace(/\/$/, "");

export type BountyTier = {
  id: string;
  title: string;
  requirement: string;
  perk: string;
};

export const BOUNTY_TIERS: BountyTier[] = [
  {
    id: "squire",
    title: "Squire",
    requirement: "Copy your first bounty link",
    perk: "+100 oracle responses when a friend signs up (existing referral rail)",
  },
  {
    id: "knight",
    title: "Knight",
    requirement: "Share to 2 channels (copy + native share)",
    perk: "Unlock Camelot Fair quest streak multiplier",
  },
  {
    id: "banneret",
    title: "Banneret",
    requirement: "Complete 3 fair districts in one day",
    perk: "Priority founder-seat urgency strip on War Chest",
  },
  {
    id: "round_table",
    title: "Round Table",
    requirement: "Founder seat or 7-day quest streak",
    perk: "Full lattice loot map + AETX eligibility path",
  },
];

export type ShareRail = {
  id: string;
  label: string;
  path: string;
  hook: string;
};

export const SHARE_RAILS: ShareRail[] = [
  {
    id: "tarot",
    label: "Seal Raid · Tarot",
    path: "/tarot",
    hook: "I just pulled a verifiable tarot seal on Excalibur Crypto.",
  },
  {
    id: "camelot",
    label: "Camelot Fair",
    path: "/camelot-fair",
    hook: "Camelot Fair: Rise of Excalibur — play the lattice, mint the mythos.",
  },
  {
    id: "war_chest",
    label: "War Chest",
    path: "/war-chest",
    hook: "My War Chest on www.excaliburcrypto.com — founder seats + quest streak live.",
  },
  {
    id: "airdrop",
    label: "Founder Airdrop",
    path: "/airdrop",
    hook: "Founder AETX eligibility + ATART practice receipts on Bitcoin.",
  },
  {
    id: "black_pearl",
    label: "Black Pearl",
    path: "/black-pearl",
    hook: "Arrr scallywag — the Black Pearl sails at www.excaliburcrypto.com/black-pearl. Plunder the lattice tonight.",
  },
  {
    id: "mind_cosmos",
    label: "Mind of the Cosmos",
    path: "/mind-of-the-cosmos",
    hook: "Mind of the Cosmos — 24/7 leftover extraction compounded into SKYNT/WETH liquidity.",
  },
  {
    id: "live_ledger",
    label: "Live mainnet ledger",
    path: "/live-ledger",
    hook: "Full contract atlas + profit flow — what is deployed, what is empty, what to optimize.",
  },
  {
    id: "overnight",
    label: "Overnight velocity",
    path: "/overnight",
    hook: "Stack founder MRR + zkEVM + bounty before UTC midnight — www.excaliburcrypto.com/overnight",
  },
  {
    id: "buy_uruu",
    label: "Buy URUU",
    path: "/buy/uruu",
    hook: "Live URUU on zkSync Era — buy path + bonding curve calculator.",
  },
];

export function shareUrl(path: string, ref?: string | null): string {
  const base = `${SITE}${path.startsWith("/") ? path : `/${path}`}`;
  if (!ref) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}ref=${encodeURIComponent(ref)}`;
}

export function shareText(rail: ShareRail, ref?: string | null): string {
  return `${rail.hook} ${shareUrl(rail.path, ref)}`;
}

const BOUNTY_PROGRESS_KEY = "camelot.bounty.progress.v1";

export type BountyProgress = {
  copies: number;
  shares: number;
};

export function getBountyProgress(): BountyProgress {
  try {
    return JSON.parse(localStorage.getItem(BOUNTY_PROGRESS_KEY) ?? "{}") as BountyProgress;
  } catch {
    return { copies: 0, shares: 0 };
  }
}

export function recordBountyCopy(): BountyProgress {
  const p = getBountyProgress();
  const next = { ...p, copies: (p.copies ?? 0) + 1 };
  try {
    localStorage.setItem(BOUNTY_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
  return next;
}

export function recordBountyShare(): BountyProgress {
  const p = getBountyProgress();
  const next = { ...p, shares: (p.shares ?? 0) + 1 };
  try {
    localStorage.setItem(BOUNTY_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
  return next;
}

export function currentBountyTier(
  progress: BountyProgress,
  questCompletedToday: number,
  streakDays: number,
  isFounder: boolean,
): BountyTier {
  if (isFounder || streakDays >= 7) return BOUNTY_TIERS[3];
  if (questCompletedToday >= 3) return BOUNTY_TIERS[2];
  if ((progress.shares ?? 0) >= 1 && (progress.copies ?? 0) >= 1) return BOUNTY_TIERS[1];
  if ((progress.copies ?? 0) >= 1) return BOUNTY_TIERS[0];
  return BOUNTY_TIERS[0];
}
