/**
 * Overnight velocity rails — operator math + raid window (UTC).
 * Aggressive UX, honest numbers. Not financial advice.
 *
 * Only real $0-capital cash path: Stripe Founders → Oracle Pro.
 */

import { FOUNDER_ECONOMICS, founderAuthHref } from "@/lib/founderEconomics";

export const FOUNDER_PRICE_USD = FOUNDER_ECONOMICS.firstMonthCents / 100;
export const FOUNDER_SEATS_CAP = FOUNDER_ECONOMICS.seatCap;
export const FOUNDER_FULL_PRICE_USD = FOUNDER_ECONOMICS.renewCents / 100;

export type OvernightRail = {
  id: string;
  title: string;
  hook: string;
  href: string;
  metric: string;
  cta: string;
  tag: "revenue" | "uruu" | "viral";
};

export const OVERNIGHT_RAILS: OvernightRail[] = [
  {
    id: "founder",
    title: "Founder MRR",
    hook: `Lock ${FOUNDER_ECONOMICS.labelFirst} first month before ${FOUNDER_SEATS_CAP} seats sell out — then ${FOUNDER_ECONOMICS.labelRenew}/mo. Stripe recurring — live today.`,
    href: founderAuthHref("overnight_founder"),
    metric: `${FOUNDER_ECONOMICS.labelFirst} → ${FOUNDER_ECONOMICS.labelRenew}/mo`,
    cta: "Claim founder seat",
    tag: "revenue",
  },
  {
    id: "uruu",
    title: "URUU · zkEVM",
    hook: "Live ERC-20 on zkSync Era. Route wallets through SphinxOS bridge + buy page. Not SaaS cash.",
    href: "/bridge?mode=mainnet",
    metric: "Chain 324 + 1101",
    cta: "Engage zkEVM",
    tag: "uruu",
  },
  {
    id: "bounty",
    title: "Bounty blast",
    hook: "Copy your ref link once, share twice, compound quest streak multipliers into founder seats.",
    href: "/bounty",
    metric: "Viral × retention",
    cta: "Open bounty board",
    tag: "viral",
  },
];

/** Seconds until next UTC midnight — "tonight's raid" window. */
export function secondsUntilUtcMidnight(now = new Date()): number {
  const end = new Date(now);
  end.setUTCHours(24, 0, 0, 0);
  return Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
}

export function formatRaidCountdown(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${m}m ${s}s`;
}

/** Operator-side first-month cash if `seats` founders subscribe tonight. */
export function founderMrrProjection(seats: number): number {
  return Math.round(seats * FOUNDER_PRICE_USD * 100) / 100;
}

/** Illustrative upside if bounty refs convert at `rate` (0–1). */
export function bountySignupProjection(refsTonight: number, convertRate = 0.08): number {
  return Math.max(0, Math.round(refsTonight * convertRate * FOUNDER_PRICE_USD * 100) / 100);
}
