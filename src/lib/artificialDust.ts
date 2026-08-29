/**
 * Artificial Dust Mill — forge crumbs so the watch has something to grind.
 *
 * Arrr: we do not loot empty space, and we do not mint 137 ETH.
 * Two forges only:
 *   repack  — grind a real leftover STOCK into N crumbs. Sum === seed. Not new money.
 *   phantom — maybe-lots for the helm to look at. spendable=false, never extractable.
 *
 * Live scatter is fail-closed: own addresses, leftover > fee, ARTIFICIAL_DUST_LIVE + key.
 * After one real sweep the well is still empty unless new leftover arrives.
 */

import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI, ethToUsd, parseWei, roundUsd, weiToEth } from "./engineSelfFund";
import { SKYNT_SOURCE_WALLET as SKYNT_PORTFOLIO_EVM } from "./zkStarknetClaim";

export const ARTIFICIAL_DUST_PATH = "/treasure/artificial-dust.json";
export const ARTIFICIAL_CRUMB_COUNT = 13;
export const SOLANA_DERIVED_EVM = "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";
export const PHANTOM_SEED = "maybe-pirate-dust-v1";

/** Tiny phantom crumbs (~1e12–1e14 wei). Demo only. */
export const PHANTOM_LOT_COUNT = 7;

export type DustKind = "repack" | "phantom";

export type ArtificialCrumb = {
  id: string;
  kind: DustKind;
  index: number;
  wei: string;
  eth: number;
  usd: number;
  spendable: boolean;
  countsAsProfit: boolean;
  destination: string;
};

export type ScatterPlan = {
  action: "scatter_own" | "skip";
  executable: boolean;
  blocker: string | null;
  crumbs: number;
  detail: string;
};

export type ArtificialDustReport = {
  kind: "artificial-dust";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  maybe: true;
  seedWei: string;
  seedEth: number;
  seedUsd: number;
  crumbCount: number;
  repack: ArtificialCrumb[];
  phantom: ArtificialCrumb[];
  extractableWei: string;
  extractableEth: number;
  extractableUsd: number;
  phantomWei: string;
  phantomUsd: number;
  scatter: ScatterPlan;
  honesty: {
    stock: true;
    repackIsSameWell: true;
    phantomNeverExtractable: true;
    doesNotMintCanonicalBooty: true;
    canonicalBootyEth: number;
    usdPerDryRun: number;
    usdPerDayAfterSweep: number;
    note: string;
  };
  note: string;
};

export function isOwnDustAddress(address: string): boolean {
  const n = address.trim().toLowerCase();
  return (
    n === TREASURE_VAULT.toLowerCase() ||
    n === SKYNT_PORTFOLIO_EVM.toLowerCase() ||
    n === SOLANA_DERIVED_EVM.toLowerCase()
  );
}

export function ownDustDestinations(): string[] {
  return [SKYNT_PORTFOLIO_EVM, TREASURE_VAULT, SOLANA_DERIVED_EVM];
}

/** Deterministic 32-bit mix — no crypto theater, just a stable maybe-mill. */
export function pirateMix(seed: string, index: number): number {
  let h = 2166136261;
  const s = `${seed}:${index}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Maybe grind leftover into crumbs. Empty when the seed cannot cover
 * live fee × crumb count — no invented dust.
 */
export function maybeRepackCrumbs(input: {
  seedWei: bigint;
  crumbCount?: number;
  feeWei?: bigint;
  dests?: string[];
  ethUsd?: number;
}): ArtificialCrumb[] {
  const crumbs = input.crumbCount && input.crumbCount > 0 ? input.crumbCount : ARTIFICIAL_CRUMB_COUNT;
  const fee = input.feeWei ?? 0n;
  const seed = input.seedWei < 0n ? 0n : input.seedWei;
  const minNeed = fee * BigInt(crumbs);
  if (seed === 0n || (fee > 0n && seed <= minNeed)) return [];

  const dests = input.dests ?? ownDustDestinations();
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const usable = fee > 0n ? seed - minNeed : seed;
  const base = usable / BigInt(crumbs);
  const rem = usable % BigInt(crumbs);
  const out: ArtificialCrumb[] = [];
  for (let i = 0; i < crumbs; i++) {
    const extra = i === crumbs - 1 ? rem : 0n;
    const feePart = fee;
    const wei = base + extra + feePart;
    const eth = weiToEth(wei);
    out.push({
      id: `repack-${i + 1}`,
      kind: "repack",
      index: i + 1,
      wei: wei.toString(),
      eth,
      usd: roundUsd(ethToUsd(eth, ethUsd)),
      spendable: true,
      countsAsProfit: true,
      destination: dests[i % dests.length],
    });
  }
  return out;
}

export function forgePhantomLots(input: {
  count?: number;
  seed?: string;
  dests?: string[];
  ethUsd?: number;
} = {}): ArtificialCrumb[] {
  const count = input.count && input.count > 0 ? input.count : PHANTOM_LOT_COUNT;
  const seed = input.seed ?? PHANTOM_SEED;
  const dests = input.dests ?? ownDustDestinations();
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const out: ArtificialCrumb[] = [];
  for (let i = 0; i < count; i++) {
    const mix = pirateMix(seed, i);
    const wei = BigInt(1_000_000_000_000) + BigInt(mix % 99_000_000_000_000);
    const eth = weiToEth(wei);
    out.push({
      id: `phantom-${i + 1}`,
      kind: "phantom",
      index: i + 1,
      wei: wei.toString(),
      eth,
      usd: roundUsd(ethToUsd(eth, ethUsd)),
      spendable: false,
      countsAsProfit: false,
      destination: dests[i % dests.length],
    });
  }
  return out;
}

export function sumCrumbWei(crumbs: ArtificialCrumb[]): bigint {
  return crumbs.reduce((n, c) => n + parseWei(c.wei), 0n);
}

export function isArtificialDustLive(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  return env.ARTIFICIAL_DUST_LIVE === "1" || env.ARTIFICIAL_DUST_LIVE === "true";
}

export function planArtificialScatter(input: {
  live: boolean;
  crumbs: ArtificialCrumb[];
  signerAddress?: string | null;
}): ScatterPlan {
  const spendable = input.crumbs.filter((c) => c.kind === "repack" && c.spendable);
  if (spendable.length === 0) {
    return {
      action: "skip",
      executable: false,
      blocker: "no_repack_crumbs",
      crumbs: 0,
      detail: "Maybe-mill had nothing to scatter — seed below fee or empty well",
    };
  }
  const stranger = spendable.find((c) => !isOwnDustAddress(c.destination));
  if (stranger) {
    return {
      action: "skip",
      executable: false,
      blocker: "stranger_destination",
      crumbs: 0,
      detail: "Refuse — artificial dust never sails to a stranger",
    };
  }
  if (!input.live) {
    return {
      action: "scatter_own",
      executable: false,
      blocker: "dry_run_default",
      crumbs: spendable.length,
      detail: "Dry-run mill — crumbs packed, no broadcast. Arrr.",
    };
  }
  const signer = (input.signerAddress ?? "").trim();
  if (!signer || !isOwnDustAddress(signer)) {
    return {
      action: "scatter_own",
      executable: false,
      blocker: "signer_missing_or_not_own",
      crumbs: spendable.length,
      detail: "ARTIFICIAL_DUST_LIVE set but signer is missing or not own — fail-closed",
    };
  }
  return {
    action: "scatter_own",
    executable: true,
    blocker: null,
    crumbs: spendable.length,
    detail: "Own signer + live gate — runner may scatter repack crumbs to own addresses only",
  };
}

export function buildArtificialDust(input: {
  seedWei?: string | bigint;
  crumbCount?: number;
  feeWei?: bigint;
  phantomCount?: number;
  live?: boolean;
  signerAddress?: string | null;
  ethUsd?: number;
  updatedAt?: string;
} = {}): ArtificialDustReport {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const seedWei = parseWei(input.seedWei ?? LAST_VACUUM_NET_WEI);
  const repack = maybeRepackCrumbs({
    seedWei,
    crumbCount: input.crumbCount,
    feeWei: input.feeWei ?? 0n,
    ethUsd,
  });
  const phantom = forgePhantomLots({ count: input.phantomCount, ethUsd });
  const extractableWei = sumCrumbWei(repack);
  const phantomWei = sumCrumbWei(phantom);
  const extractableEth = weiToEth(extractableWei);
  const live = !!input.live;
  const scatter = planArtificialScatter({
    live,
    crumbs: [...repack, ...phantom],
    signerAddress: input.signerAddress,
  });

  return {
    kind: "artificial-dust",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: live ? "live" : "dry-run",
    maybe: true,
    seedWei: seedWei.toString(),
    seedEth: weiToEth(seedWei),
    seedUsd: roundUsd(ethToUsd(weiToEth(seedWei), ethUsd)),
    crumbCount: repack.length,
    repack,
    phantom,
    extractableWei: extractableWei.toString(),
    extractableEth,
    extractableUsd: roundUsd(ethToUsd(extractableEth, ethUsd)),
    phantomWei: phantomWei.toString(),
    phantomUsd: roundUsd(ethToUsd(weiToEth(phantomWei), ethUsd)),
    scatter,
    honesty: {
      stock: true,
      repackIsSameWell: true,
      phantomNeverExtractable: true,
      doesNotMintCanonicalBooty: true,
      canonicalBootyEth: CANONICAL_BOOTY_ETH,
      usdPerDryRun: roundUsd(ethToUsd(extractableEth, ethUsd)),
      usdPerDayAfterSweep: 0,
      note: "Repack crumbs are the same leftover well, ground finer. Phantom lots are maybe-dust — not spendable, not profit. After one real sweep: $0/day. Does not mint 137 ETH.",
    },
    note:
      repack.length === 0
        ? "Arrr — the maybe-mill stayed quiet. Seed could not cover live fee × crumbs. No invented dust."
        : `Arrr — ${repack.length} repack crumbs (same well) plus ${phantom.length} phantom maybe-lots. Phantoms never count as profit.`,
  };
}

export function serializeArtificialDust(report: ArtificialDustReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
