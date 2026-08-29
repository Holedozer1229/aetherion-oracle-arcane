/**
 * Overnight velocity rails — operator math + raid window (UTC).
 * Aggressive UX, honest numbers. Not financial advice.
 */

export const FOUNDER_PRICE_USD = 5.99;
export const FOUNDER_SEATS_CAP = 500;
export const FOUNDER_FULL_PRICE_USD = 49.99;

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
    hook: "Lock $5.99/mo before 500 seats sell out. Stripe recurring — live today.",
    href: "/auth?from=overnight_founder",
    metric: `$${FOUNDER_PRICE_USD}/mo × seats`,
    cta: "Claim founder seat",
    tag: "revenue",
  },
  {
    id: "uruu",
    title: "URUU · zkEVM",
    hook: "Live ERC-20 on zkSync Era. Route wallets through SphinxOS bridge + buy page.",
    href: "/bridge?mode=mainnet",
    metric: "Chain 324 + 1101",
    cta: "Engage zkEVM",
    tag: "uruu",
  },
  {
    id: "bounty",
    title: "Bounty blast",
    hook: "Copy your ref link once, share twice, compound quest streak multipliers.",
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

/** Operator-side MRR if `seats` founders subscribe tonight. */
export function founderMrrProjection(seats: number): number {
  return Math.round(seats * FOUNDER_PRICE_USD * 100) / 100;
}

/** Illustrative upside if bounty refs convert at `rate` (0–1). */
export function bountySignupProjection(refsTonight: number, convertRate = 0.08): number {
  return Math.max(0, Math.round(refsTonight * convertRate * FOUNDER_PRICE_USD * 100) / 100);
}
