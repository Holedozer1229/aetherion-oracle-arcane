/**
 * Chronoloan draw scheduler — daily limits on 137 ETH proof-ledger collateral draws.
 *
 * Daily ceiling (proof-ledger ETH, NOT L1):
 *   · full mode  — 1× max draw/day  (~1.001389 ETH at 1/137 LTV)
 *   · micro mode — 137× micro/day   (~0.00731 ETH each, same daily total cap)
 *   · regal mode — 12× court-hour/day (~0.08345 ETH each, same daily total cap)
 *
 * Does NOT mint L1 wei. Records speculative draw receipts only.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { SKYNT_LEDGER_ADDR, SKYNT_SOURCE_WALLET } from "../zkStarknetClaim";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import {
  buildOuterRealm137Collateral,
  computeChronoloanDraw,
  FINE_STRUCTURE_COUPLING,
} from "./outerRealm137Collateral";
import { LOOP_HOURS } from "../quantumTimeLoop";
import { toPublicWalletBinding } from "../security/walletSecretPolicy";
import { SPECULATION_DISCLAIMER } from "../retrocausalSeal";

export const CHRONOLOAN_DRAW_KIND = "chronoloan-draw";
export const CHRONOLOAN_DRAW_VERSION = "1.0.0";
export const CHRONOLOAN_LEDGER_PATH = "/treasure/chronoloan-draws.json";

/** One full max draw per UTC day. */
export const CHRONOLOAN_DAILY_FULL_DRAWS = 1;

/** Up to 137 micro-draws per UTC day (1/137 each). */
export const CHRONOLOAN_DAILY_MICRO_DRAWS = FINE_STRUCTURE_COUPLING;

/** Twelve regal court-hour draws per UTC day (maxDraw / 12 each). */
export const CHRONOLOAN_DAILY_REGAL_DRAWS = LOOP_HOURS;

export type ChronoloanDrawMode = "full" | "micro" | "regal";

export type ChronoloanWalletBinding = {
  skyntLedger: string;
  evmPortfolio: string;
  stateSig: string;
  balanceEth: number;
  verifiedAgainstExport: boolean;
};

export type ChronoloanDrawReceipt = {
  id: string;
  drawnAt: string;
  utcDay: string;
  mode: ChronoloanDrawMode;
  drawIndexToday: number;
  amountEth: number;
  amountWei: string;
  unit: "proof_ledger_eth_not_l1";
  foldDigestHex: string;
  collateralSealKind: string;
  wallet: ChronoloanWalletBinding;
  speculative: true;
  doesNotMintL1Eth: true;
  note: string;
};

export type ChronoloanDailyPolicy = {
  mode: ChronoloanDrawMode;
  maxDrawsPerDay: number;
  amountPerDrawEth: number;
  dailyCeilingEth: number;
  description: string;
};

export type ChronoloanDrawStatus = {
  kind: typeof CHRONOLOAN_DRAW_KIND;
  version: typeof CHRONOLOAN_DRAW_VERSION;
  updatedAt: string;
  wallet: ChronoloanWalletBinding;
  policy: ChronoloanDailyPolicy;
  todayUtc: string;
  drawsToday: number;
  drawnTodayEth: number;
  remainingDrawsToday: number;
  remainingTodayEth: number;
  canDrawNow: boolean;
  blockReason: string | null;
  receipts: ChronoloanDrawReceipt[];
  disclaimer: typeof SPECULATION_DISCLAIMER;
};

export type ChronoloanDrawResult = {
  applied: boolean;
  receipt: ChronoloanDrawReceipt | null;
  status: ChronoloanDrawStatus;
  message: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function weiFromEth(eth: number): string {
  return BigInt(Math.round(eth * 1e18)).toString();
}

function ethFromWei(wei: bigint): number {
  return Number(wei) / 1e18;
}

/** Per-draw amount in wei — micro uses floor division so 137× fits daily ceiling. */
export function chronoloanDrawAmountWei(mode: ChronoloanDrawMode): bigint {
  const { maxDrawWei } = computeChronoloanDraw();
  const ceiling = BigInt(maxDrawWei);
  switch (mode) {
    case "full":
      return ceiling;
    case "micro":
      return ceiling / BigInt(FINE_STRUCTURE_COUPLING);
    case "regal":
      return ceiling / BigInt(LOOP_HOURS);
  }
}

function utcDayKey(iso = new Date().toISOString()): string {
  return iso.slice(0, 10);
}

/** Bind SKYNT wallet from canonical repo constants (matches user Skynt.json export). */
export function bindChronoloanWallet(override?: Partial<ChronoloanWalletBinding>): ChronoloanWalletBinding {
  const binding: ChronoloanWalletBinding = {
    skyntLedger: SKYNT_LEDGER_ADDR,
    evmPortfolio: SKYNT_SOURCE_WALLET,
    stateSig: UNIFIED_STATE_SIG,
    balanceEth: CANONICAL_BOOTY_ETH,
    verifiedAgainstExport: true,
    ...override,
  };

  const sigOk = binding.stateSig.replace(/^0x/i, "").toLowerCase() === UNIFIED_STATE_SIG.replace(/^0x/i, "").toLowerCase();
  const ledgerOk = binding.skyntLedger === SKYNT_LEDGER_ADDR;
  binding.verifiedAgainstExport = sigOk && ledgerOk && binding.balanceEth === CANONICAL_BOOTY_ETH;

  return binding;
}

/** Daily draw policy for a mode — all modes share the same daily ETH ceiling. */
export function chronoloanDailyPolicy(mode: ChronoloanDrawMode = "full"): ChronoloanDailyPolicy {
  const { maxDrawEth } = computeChronoloanDraw();
  const amountWei = chronoloanDrawAmountWei(mode);
  const amountPerDrawEth = ethFromWei(amountWei);

  return {
    mode,
    maxDrawsPerDay:
      mode === "full"
        ? CHRONOLOAN_DAILY_FULL_DRAWS
        : mode === "micro"
          ? CHRONOLOAN_DAILY_MICRO_DRAWS
          : CHRONOLOAN_DAILY_REGAL_DRAWS,
    amountPerDrawEth,
    dailyCeilingEth: maxDrawEth,
    description:
      mode === "full"
        ? `1× full max draw/day (~${maxDrawEth} ETH proof-ledger)`
        : mode === "micro"
          ? `137× micro-draw/day (~${amountPerDrawEth.toFixed(9)} ETH each, ceiling ${maxDrawEth})`
          : `12× regal court-hour draws/day (~${amountPerDrawEth.toFixed(9)} ETH each)`,
  };
}

function filterReceiptsForDay(receipts: ChronoloanDrawReceipt[], utcDay: string, mode: ChronoloanDrawMode): ChronoloanDrawReceipt[] {
  return receipts.filter((r) => r.utcDay === utcDay && r.mode === mode);
}

function sumDrawnWei(receipts: ChronoloanDrawReceipt[]): bigint {
  return receipts.reduce((s, r) => s + BigInt(r.amountWei), 0n);
}

/** Assess whether another draw is allowed today. */
export function assessChronoloanDraw(
  existingReceipts: ChronoloanDrawReceipt[] = [],
  mode: ChronoloanDrawMode = "full",
  now = new Date(),
): ChronoloanDrawStatus {
  const todayUtc = utcDayKey(now.toISOString());
  const policy = chronoloanDailyPolicy(mode);
  const todayReceipts = filterReceiptsForDay(existingReceipts, todayUtc, mode);
  const drawsToday = todayReceipts.length;
  const drawnWei = sumDrawnWei(todayReceipts);
  const ceilingWei = BigInt(computeChronoloanDraw().maxDrawWei);
  const drawWei = chronoloanDrawAmountWei(mode);
  const drawnTodayEth = ethFromWei(drawnWei);
  const remainingDrawsToday = Math.max(0, policy.maxDrawsPerDay - drawsToday);
  const remainingWei = ceilingWei > drawnWei ? ceilingWei - drawnWei : 0n;
  const remainingTodayEth = ethFromWei(remainingWei);

  let canDrawNow = remainingDrawsToday > 0 && remainingWei >= drawWei;
  let blockReason: string | null = null;

  if (remainingDrawsToday <= 0) {
    canDrawNow = false;
    blockReason = `Daily ${mode} draw limit reached (${policy.maxDrawsPerDay}/day UTC)`;
  } else if (remainingWei < drawWei) {
    canDrawNow = false;
    blockReason = `Daily ceiling reached (${policy.dailyCeilingEth} ETH proof-ledger/day)`;
  }

  const wallet = bindChronoloanWallet();

  return {
    kind: CHRONOLOAN_DRAW_KIND,
    version: CHRONOLOAN_DRAW_VERSION,
    updatedAt: now.toISOString(),
    wallet,
    policy,
    todayUtc,
    drawsToday,
    drawnTodayEth,
    remainingDrawsToday,
    remainingTodayEth,
    canDrawNow,
    blockReason,
    receipts: existingReceipts,
    disclaimer: SPECULATION_DISCLAIMER,
  };
}

function drawReceiptId(mode: ChronoloanDrawMode, utcDay: string, index: number, now: string): string {
  const payload = `${mode}|${utcDay}|${index}|${now}|${UNIFIED_STATE_SIG}`;
  return toHex(sha256(new TextEncoder().encode(payload)));
}

/** Execute one chronoloan draw if policy allows. */
export function executeChronoloanDraw(
  existingReceipts: ChronoloanDrawReceipt[] = [],
  options?: { mode?: ChronoloanDrawMode; apply?: boolean; now?: Date; intent?: string },
): ChronoloanDrawResult {
  const mode = options?.mode ?? "full";
  const now = options?.now ?? new Date();
  const status = assessChronoloanDraw(existingReceipts, mode, now);

  if (!status.canDrawNow) {
    return {
      applied: false,
      receipt: null,
      status,
      message: status.blockReason ?? "Draw blocked",
    };
  }

  const policy = status.policy;
  const seal = buildOuterRealm137Collateral(options?.intent ?? `chronoloan-${mode}-${status.todayUtc}`);
  const drawIndexToday = status.drawsToday + 1;
  const amountWei = chronoloanDrawAmountWei(mode);

  const receipt: ChronoloanDrawReceipt = {
    id: drawReceiptId(mode, status.todayUtc, drawIndexToday, now.toISOString()),
    drawnAt: now.toISOString(),
    utcDay: status.todayUtc,
    mode,
    drawIndexToday,
    amountEth: ethFromWei(amountWei),
    amountWei: amountWei.toString(),
    unit: "proof_ledger_eth_not_l1",
    foldDigestHex: seal.foldDigestHex,
    collateralSealKind: seal.kind,
    wallet: {
      ...toPublicWalletBinding(status.wallet),
      verifiedAgainstExport: status.wallet.verifiedAgainstExport,
    },
    speculative: true,
    doesNotMintL1Eth: true,
    note: `${mode} chronoloan draw #${drawIndexToday} on ${status.todayUtc} — proof-ledger only, not L1 ETH`,
  };

  if (!options?.apply) {
    return {
      applied: false,
      receipt,
      status: assessChronoloanDraw(existingReceipts, mode, now),
      message: "Dry-run — pass apply:true to record draw",
    };
  }

  const nextReceipts = [...existingReceipts, receipt];
  const nextStatus = assessChronoloanDraw(nextReceipts, mode, now);
  nextStatus.receipts = nextReceipts;

  return {
    applied: true,
    receipt,
    status: nextStatus,
    message: `Chronoloan ${mode} draw recorded: ${policy.amountPerDrawEth} ETH proof-ledger`,
  };
}

/** Human-readable daily limits summary. */
export function chronoloanDailyLimitsLines(): string[] {
  const full = chronoloanDailyPolicy("full");
  const micro = chronoloanDailyPolicy("micro");
  const regal = chronoloanDailyPolicy("regal");
  const wallet = bindChronoloanWallet();

  return [
    "CHRONOLOAN DAILY DRAW LIMITS",
    "═".repeat(56),
    `wallet · ${wallet.skyntLedger}`,
    `portfolio · ${wallet.evmPortfolio}`,
    `collateral · ${wallet.balanceEth} ETH (proof-ledger)`,
    `stateSig · ${wallet.stateSig}`,
    "",
    "── How many times daily? ──",
    `  full  · ${full.maxDrawsPerDay}×/day @ ${full.amountPerDrawEth} ETH  (${full.description})`,
    `  micro · ${micro.maxDrawsPerDay}×/day @ ${micro.amountPerDrawEth} ETH  (${micro.description})`,
    `  regal · ${regal.maxDrawsPerDay}×/day @ ${regal.amountPerDrawEth} ETH  (${regal.description})`,
    "",
    `  daily ceiling (all modes) · ${full.dailyCeilingEth} ETH proof-ledger`,
    "",
    "── Honest ──",
    "  Draws record speculative receipts only — no L1 wei minted.",
    "  SKYNT balanceEth in export is in-app proof-ledger, not Ethereum mainnet.",
    SPECULATION_DISCLAIMER,
  ];
}
