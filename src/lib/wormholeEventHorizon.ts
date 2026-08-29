/**
 * Wormhole event-horizon scanner — own-wallet leftovers only.
 *
 * Heuristic (not a physics engine):
 *   Event horizon     = redeem gas ≈ transfer value
 *   Reverse entropy   = rank leftover / value (the economically abandoned tail)
 *   Strange attractor = cluster unredeemed VAAs, incomplete attestations,
 *                       Portal wrapped-asset dust, and OUR emitter sequence gaps
 *
 * Harvest ONLY when emitter or recipient is a documented own address.
 * Public abandoned-dust aggregates are inventory_only — never a stranger claim list.
 * 137 ETH is ledger-only. 0.00712 ETH is a different well (zkSync/L1 dust).
 * Dry-run default. Live redeem is gated and fail-closed.
 */

import { getAddress } from "viem";
import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { SKYNT_PORTFOLIO_EVM } from "./bridgeKeyResolver";
import {
  WORMHOLE_ETHEREUM_CHAIN_ID,
  WORMHOLE_SOLANA_CHAIN_ID,
  WORMHOLE_TOKEN_BRIDGE_ETH,
} from "./bootySolSwap";

export const WORMHOLESCAN_API_DEFAULT = "https://api.wormholescan.io";
export const ETHEREUM_RPC_DEFAULT = "https://ethereum.publicnode.com";
export const ZKSYNC_RPC_DEFAULT = "https://mainnet.era.zksync.io";
export const HORIZON_STATUS_PATH = "/treasure/wormhole-event-horizon.json";

export const SKYNT_PORTFOLIO = SKYNT_SOURCE_WALLET;
export const SOLANA_DEPLOY_WALLET = "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt";
/** Solana-derived secp256k1 operator (first 32 bytes of deploy keypair). */
export const SOLANA_DERIVED_EVM = "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";

/** Typical Token Bridge completeTransfer / completeTransferAndUnwrapETH. */
export const REDEEM_GAS_UNITS = 180_000n;
/** Leftover / value at or below this is the event-horizon tail. */
export const HORIZON_TAIL_RATIO = 0.25;
/** zkSync/L1 vacuum leftover — a different well unless Wormhole Scan says otherwise. */
export const ZKSYNC_L1_DUST_ETH = 0.00712;

export const OWN_EVM_ADDRESSES = [
  TREASURE_VAULT,
  SKYNT_PORTFOLIO,
  SKYNT_PORTFOLIO_EVM,
  SOLANA_DERIVED_EVM,
] as const;

export const OWN_SOLANA_ADDRESSES = [SOLANA_DEPLOY_WALLET] as const;

export type HorizonRole =
  | "treasure_vault"
  | "skynt_portfolio"
  | "solana_derived_evm"
  | "solana_deploy";

export type AttractorKind =
  | "unredeemed_vaa"
  | "incomplete_attestation"
  | "wrapped_portal_dust"
  | "emitter_sequence_gap";

export type HarvestClass = "harvestable" | "inventory_only";

export type HorizonCandidate = {
  id: string;
  emitter: string;
  recipient: string;
  fromAddress?: string;
  sourceChain?: number | null;
  targetChain?: number | null;
  sequence?: string | null;
  valueWei: bigint;
  redeemCostWei: bigint;
  redeemed: boolean;
  attestationComplete: boolean;
  portalWrapped: boolean;
  tokenSymbol?: string | null;
};

export type HorizonScore = {
  id: string;
  scoreWei: bigint;
  leftoverRatio: number | null;
  onHorizon: boolean;
  harvestClass: HarvestClass;
  ownUnredeemed: boolean;
  ownRecipient: boolean;
  ownEmitter: boolean;
  attractors: AttractorKind[];
  harvestable: boolean;
  reason: string;
};

export type SequenceGap = {
  emitter: string;
  role: HorizonRole;
  chainId: number;
  missing: string[];
  observed: string[];
};

export type RedeemPlan = {
  id: string;
  action: "redeem_own_vaa" | "skip";
  executable: boolean;
  harvestable: boolean;
  blocker: string | null;
  detail: string;
};

export type AttractorMap = {
  label: "inventory_only";
  harvestable: false;
  sampledOperations: number;
  unredeemedCount: number;
  horizonTailCount: number;
  horizonTailValueWei: string;
  horizonTailUsd: number;
  governorEnqueuedCount: number;
  note: string;
};

export type WormholeHorizonStatus = {
  kind: "wormhole-event-horizon";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  heuristic: {
    eventHorizon: string;
    reverseEntropy: string;
    strangeAttractor: string;
    note: string;
  };
  rpc: { ethereum: string; zksync: string };
  api: {
    base: string;
    ok: boolean;
    queriedAddresses: string[];
    failClosed: boolean;
    error?: string;
  };
  ownWallets: Array<{ address: string; role: HorizonRole; chain: "evm" | "solana" }>;
  liveGas: {
    l1WeiPerGas: string;
    redeemGas: string;
    redeemCostWei: string;
    source: "live" | "fallback" | "unavailable";
  };
  ownHarvestable: Array<Record<string, unknown>>;
  ownUnredeemed: Array<Record<string, unknown>>;
  ownOutboundUnredeemed: Array<Record<string, unknown>>;
  sequenceGaps: SequenceGap[];
  attractorMap: AttractorMap;
  plannedRedeems: RedeemPlan[];
  blockers: string[];
  honesty: {
    ownUnredeemedFound: boolean;
    ownHarvestableFound: boolean;
    cannotFundCanonicalBooty: true;
    canonicalBootyEth: number;
    canonicalBootyIsLedgerOnly: true;
    zkSyncDustWellIsDifferent: true;
    zkSyncLeftoverEth: number;
    ethUsdOracle: number;
    note: string;
  };
  note: string;
};

const EVM_40 = /^0x[0-9a-fA-F]{40}$/;
const EVM_64 = /^0x[0-9a-fA-F]{64}$/;

export function isEvmAddress(value: string | null | undefined): boolean {
  return !!value && EVM_40.test(value.trim());
}

/** Wormhole 32-byte hex → last 20 bytes as checksum EVM, else Solana/raw. */
export function normalizeParty(address: string | null | undefined): string {
  if (!address) return "";
  const t = address.trim();
  if (!t) return "";
  if (EVM_64.test(t)) {
    try {
      return getAddress(`0x${t.slice(-40)}`);
    } catch {
      return t.toLowerCase();
    }
  }
  if (EVM_40.test(t)) {
    try {
      return getAddress(t);
    } catch {
      return t.toLowerCase();
    }
  }
  return t;
}

function eqParty(a: string, b: string): boolean {
  const na = normalizeParty(a);
  const nb = normalizeParty(b);
  if (!na || !nb) return false;
  if (isEvmAddress(na) && isEvmAddress(nb)) return na.toLowerCase() === nb.toLowerCase();
  return na === nb;
}

const OWN_NORMALIZED = [
  ...OWN_EVM_ADDRESSES.map((a) => normalizeParty(a)),
  ...OWN_SOLANA_ADDRESSES,
];

export function isOwnAddress(address: string | null | undefined): boolean {
  const n = normalizeParty(address);
  if (!n) return false;
  return OWN_NORMALIZED.some((own) => eqParty(n, own));
}

export function roleForOwnAddress(address: string): HorizonRole | null {
  const n = normalizeParty(address);
  if (eqParty(n, TREASURE_VAULT)) return "treasure_vault";
  if (eqParty(n, SKYNT_PORTFOLIO) || eqParty(n, SKYNT_PORTFOLIO_EVM)) return "skynt_portfolio";
  if (eqParty(n, SOLANA_DERIVED_EVM)) return "solana_derived_evm";
  if (n === SOLANA_DEPLOY_WALLET) return "solana_deploy";
  return null;
}

export function documentedOwnWallets(): Array<{ address: string; role: HorizonRole; chain: "evm" | "solana" }> {
  return [
    { address: TREASURE_VAULT, role: "treasure_vault", chain: "evm" },
    { address: SKYNT_PORTFOLIO, role: "skynt_portfolio", chain: "evm" },
    { address: SOLANA_DERIVED_EVM, role: "solana_derived_evm", chain: "evm" },
    { address: SOLANA_DEPLOY_WALLET, role: "solana_deploy", chain: "solana" },
  ];
}

export function ownQueryAddresses(): string[] {
  return [TREASURE_VAULT, SKYNT_PORTFOLIO, SOLANA_DERIVED_EVM, SOLANA_DEPLOY_WALLET];
}

export function weiToEthNumber(wei: bigint): number {
  if (wei === 0n) return 0;
  const neg = wei < 0n;
  const abs = neg ? -wei : wei;
  const whole = abs / 10n ** 18n;
  const frac = abs % 10n ** 18n;
  const n = Number(whole) + Number(frac) / 1e18;
  return neg ? -n : n;
}

export function ethToUsd(eth: number, ethUsd = ETH_USD_ORACLE): number {
  return eth * ethUsd;
}

export function parseAtomic(value: unknown): bigint {
  if (value == null) return 0n;
  if (typeof value === "bigint") return value < 0n ? 0n : value;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return 0n;
    try {
      return BigInt(Math.floor(value));
    } catch {
      return 0n;
    }
  }
  const t = String(value).trim();
  if (!t) return 0n;
  try {
    if (t.startsWith("0x") || t.startsWith("0X")) {
      if (t.length <= 2) return 0n;
      const n = BigInt(t);
      return n < 0n ? 0n : n;
    }
    if (!/^\d+$/.test(t)) return 0n;
    return BigInt(t);
  } catch {
    return 0n;
  }
}

export function redeemCostWei(l1WeiPerGas: bigint, gas = REDEEM_GAS_UNITS): bigint {
  if (l1WeiPerGas <= 0n || gas <= 0n) return 0n;
  return l1WeiPerGas * gas;
}

/**
 * Event-horizon leftover: score = value − redeem cost.
 * Positive score is still sweepable; ratio near 0 sits on the horizon tail.
 */
export function scoreHorizon(valueWei: bigint, costWei: bigint): {
  scoreWei: bigint;
  leftoverRatio: number | null;
  onHorizon: boolean;
} {
  const value = valueWei < 0n ? 0n : valueWei;
  const cost = costWei < 0n ? 0n : costWei;
  const scoreWei = value - cost;
  if (value === 0n) {
    return { scoreWei, leftoverRatio: null, onHorizon: false };
  }
  const leftoverRatio = Number(scoreWei) / Number(value);
  const onHorizon = scoreWei > 0n && leftoverRatio <= HORIZON_TAIL_RATIO;
  return { scoreWei, leftoverRatio, onHorizon };
}

function uniqueAttractors(list: AttractorKind[]): AttractorKind[] {
  return [...new Set(list)];
}

/**
 * Classify one transfer. Strangers are never harvestable.
 * Own unredeemed are always listed; harvestable only when leftover > live fee
 * and the recipient is us (completing a stranger-bound VAA is not a harvest).
 */
export function classifyHorizonCandidate(c: HorizonCandidate): HorizonScore {
  const ownEmitter = isOwnAddress(c.emitter) || isOwnAddress(c.fromAddress);
  const ownRecipient = isOwnAddress(c.recipient);
  const ownParty = ownEmitter || ownRecipient;
  const { scoreWei, leftoverRatio, onHorizon } = scoreHorizon(c.valueWei, c.redeemCostWei);
  const ownUnredeemed = ownParty && !c.redeemed;

  const attractors: AttractorKind[] = [];
  if (!c.redeemed) attractors.push("unredeemed_vaa");
  if (!c.attestationComplete) attractors.push("incomplete_attestation");
  if (c.portalWrapped) attractors.push("wrapped_portal_dust");

  if (!ownParty) {
    return {
      id: c.id,
      scoreWei,
      leftoverRatio,
      onHorizon,
      harvestClass: "inventory_only",
      ownUnredeemed: false,
      ownRecipient,
      ownEmitter,
      attractors: uniqueAttractors(attractors),
      harvestable: false,
      reason: "inventory_only — stranger transfer; not harvestable",
    };
  }

  if (c.redeemed) {
    return {
      id: c.id,
      scoreWei,
      leftoverRatio,
      onHorizon,
      harvestClass: "inventory_only",
      ownUnredeemed: false,
      ownRecipient,
      ownEmitter,
      attractors: uniqueAttractors(attractors),
      harvestable: false,
      reason: "already redeemed",
    };
  }

  if (!ownRecipient) {
    return {
      id: c.id,
      scoreWei,
      leftoverRatio,
      onHorizon,
      harvestClass: "inventory_only",
      ownUnredeemed: true,
      ownRecipient,
      ownEmitter,
      attractors: uniqueAttractors(attractors),
      harvestable: false,
      reason: "own outbound unredeemed — completing it would pay the stranger recipient",
    };
  }

  if (scoreWei <= 0n) {
    return {
      id: c.id,
      scoreWei,
      leftoverRatio,
      onHorizon: false,
      harvestClass: "inventory_only",
      ownUnredeemed: true,
      ownRecipient,
      ownEmitter,
      attractors: uniqueAttractors(attractors),
      harvestable: false,
      reason: "own unredeemed but leftover ≤ live redeem fee",
    };
  }

  return {
    id: c.id,
    scoreWei,
    leftoverRatio,
    onHorizon,
    harvestClass: "harvestable",
    ownUnredeemed: true,
    ownRecipient,
    ownEmitter,
    attractors: uniqueAttractors(attractors),
    harvestable: true,
    reason: onHorizon
      ? "own unredeemed sitting on the event-horizon tail"
      : "own unredeemed with leftover > live redeem fee",
  };
}

/**
 * Reverse-entropy rank: closest to the horizon first (smallest leftover ratio
 * among score > 0), then remaining own unredeemed regardless of size.
 */
export function rankReverseEntropy(
  candidates: HorizonCandidate[],
): Array<HorizonCandidate & { score: HorizonScore; rank: number }> {
  const scored = candidates.map((c) => ({ c, score: classifyHorizonCandidate(c) }));
  const horizonTail = scored.filter((x) => x.score.harvestable && x.score.onHorizon);
  const ownOther = scored.filter(
    (x) => x.score.ownUnredeemed && !horizonTail.some((h) => h.c.id === x.c.id),
  );
  const restHarvestable = scored.filter(
    (x) => x.score.harvestable && !x.score.onHorizon && !ownOther.some((o) => o.c.id === x.c.id),
  );

  const byRatio = (a: (typeof scored)[number], b: (typeof scored)[number]) => {
    const ra = a.score.leftoverRatio ?? Number.POSITIVE_INFINITY;
    const rb = b.score.leftoverRatio ?? Number.POSITIVE_INFINITY;
    if (ra !== rb) return ra - rb;
    if (a.score.scoreWei === b.score.scoreWei) return a.c.id.localeCompare(b.c.id);
    return a.score.scoreWei < b.score.scoreWei ? -1 : 1;
  };

  horizonTail.sort(byRatio);
  restHarvestable.sort(byRatio);
  ownOther.sort((a, b) => {
    if (a.score.harvestable !== b.score.harvestable) return a.score.harvestable ? -1 : 1;
    return byRatio(a, b);
  });

  const ordered = [...horizonTail, ...restHarvestable, ...ownOther];
  const seen = new Set<string>();
  const unique = ordered.filter((x) => {
    if (seen.has(x.c.id)) return false;
    seen.add(x.c.id);
    return true;
  });

  return unique.map((x, i) => ({ ...x.c, score: x.score, rank: i + 1 }));
}

export function findOwnEmitterSequenceGaps(
  operations: Array<{ emitter: string; sequence?: string | null; sourceChain?: number | null }>,
): SequenceGap[] {
  const buckets = new Map<string, { emitter: string; chainId: number; seqs: bigint[] }>();
  for (const op of operations) {
    if (!isOwnAddress(op.emitter)) continue;
    const seq = parseAtomic(op.sequence);
    if (seq <= 0n) continue;
    const chainId = typeof op.sourceChain === "number" ? op.sourceChain : 0;
    const key = `${normalizeParty(op.emitter)}:${chainId}`;
    const row = buckets.get(key) ?? { emitter: normalizeParty(op.emitter), chainId, seqs: [] };
    row.seqs.push(seq);
    buckets.set(key, row);
  }

  const gaps: SequenceGap[] = [];
  for (const row of buckets.values()) {
    const unique = [...new Set(row.seqs)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (unique.length === 0) continue;
    const min = unique[0];
    const max = unique[unique.length - 1];
    const have = new Set(unique.map((s) => s.toString()));
    const missing: string[] = [];
    for (let s = min + 1n; s < max; s++) {
      const t = s.toString();
      if (!have.has(t)) missing.push(t);
    }
    if (missing.length === 0) continue;
    const role = roleForOwnAddress(row.emitter);
    if (!role) continue;
    gaps.push({
      emitter: row.emitter,
      role,
      chainId: row.chainId,
      missing,
      observed: unique.map((s) => s.toString()),
    });
  }
  return gaps;
}

export function isLiveRedeemEnabled(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  const flags = [env.VACUUM_LIVE, env.VACUUM_SWEEP, env.WORMHOLE_SWEEP, env.SWEEP];
  return flags.some((v) => v === "1" || v === "true");
}

/**
 * Fail-closed redeem planner. Never plans a stranger VAA.
 * Broadcast still requires a signing key in the runner — this module does not send txs.
 */
export function planOwnRedeem(
  candidate: HorizonCandidate,
  opts: {
    live: boolean;
    signerAddress?: string | null;
    vaaPresent?: boolean;
  },
): RedeemPlan {
  const score = classifyHorizonCandidate(candidate);
  if (!score.harvestable || !score.ownRecipient) {
    return {
      id: candidate.id,
      action: "skip",
      executable: false,
      harvestable: false,
      blocker: score.harvestClass === "inventory_only" ? "inventory_only_or_not_own_recipient" : "not_harvestable",
      detail: score.reason,
    };
  }
  if (!opts.live) {
    return {
      id: candidate.id,
      action: "redeem_own_vaa",
      executable: false,
      harvestable: true,
      blocker: "dry_run_default",
      detail: "Own leftover sits above the horizon — dry-run, no broadcast",
    };
  }
  const signer = opts.signerAddress ? normalizeParty(opts.signerAddress) : "";
  if (!signer || !isOwnAddress(signer)) {
    return {
      id: candidate.id,
      action: "redeem_own_vaa",
      executable: false,
      harvestable: true,
      blocker: "signer_missing_or_not_own",
      detail: "VACUUM_LIVE/SWEEP set but signer is missing or not an own address — fail-closed",
    };
  }
  if (!opts.vaaPresent) {
    return {
      id: candidate.id,
      action: "redeem_own_vaa",
      executable: false,
      harvestable: true,
      blocker: "vaa_bytes_missing",
      detail: "Live gate open but VAA bytes unavailable — fail-closed, no broadcast",
    };
  }
  return {
    id: candidate.id,
    action: "redeem_own_vaa",
    executable: true,
    harvestable: true,
    blocker: null,
    detail: "Own recipient + live gate + VAA present — runner may broadcast completeTransfer",
  };
}

export function isRedeemedOperation(op: Record<string, unknown>): boolean {
  const target = (op.targetChain ?? op.destinationTx ?? op.destination) as Record<string, unknown> | undefined;
  if (!target || typeof target !== "object") return false;
  const status = String(target.status ?? "").toLowerCase();
  if (status === "completed" || status === "redeemed" || status === "destination_tx") return true;
  if (target.transaction || target.txHash || target.hash) return true;
  return false;
}

export function isAttestationComplete(op: Record<string, unknown>): boolean {
  const vaa = op.vaa as Record<string, unknown> | undefined;
  if (vaa && (vaa.raw || vaa.guardianSetIndex != null || Array.isArray(vaa))) return true;
  const content = op.content as Record<string, unknown> | undefined;
  if (content?.payload || content?.standarizedProperties || content?.standardizedProperties) {
    const status = String((op.sourceChain as Record<string, unknown> | undefined)?.status ?? "").toLowerCase();
    if (status === "confirmed" || status === "completed") return true;
  }
  return Boolean(vaa);
}

export function isPortalWrapped(op: Record<string, unknown>): boolean {
  const content = (op.content ?? {}) as Record<string, unknown>;
  const props = (content.standarizedProperties ??
    content.standardizedProperties ??
    {}) as Record<string, unknown>;
  const apps = [
    ...(Array.isArray(props.appIds) ? props.appIds : []),
    ...(Array.isArray((op as { appIds?: unknown }).appIds) ? ((op as { appIds: unknown[] }).appIds) : []),
  ].map((a) => String(a).toLowerCase());
  if (apps.some((a) => a.includes("portal") || a.includes("token_bridge") || a.includes("tokenbridge"))) {
    return true;
  }
  const symbol = String(
    (op.data as Record<string, unknown> | undefined)?.symbol ?? props.symbol ?? "",
  ).toUpperCase();
  return symbol.startsWith("W") && (symbol.includes("WETH") || symbol.includes("WSOL") || symbol.includes("WBNB"));
}

function pickUsdAmount(op: Record<string, unknown>): number | null {
  const data = (op.data ?? {}) as Record<string, unknown>;
  const content = (op.content ?? {}) as Record<string, unknown>;
  const props = (content.standarizedProperties ??
    content.standardizedProperties ??
    {}) as Record<string, unknown>;
  const candidates = [data.usdAmount, data.volumeUsd, props.feeUSD, (op as { usdAmount?: unknown }).usdAmount];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function pickTokenAmount(op: Record<string, unknown>): { amount: bigint; decimals: number } | null {
  const content = (op.content ?? {}) as Record<string, unknown>;
  const props = (content.standarizedProperties ??
    content.standardizedProperties ??
    {}) as Record<string, unknown>;
  const payload = (content.payload ?? {}) as Record<string, unknown>;
  const raw =
    payload.amount ??
    props.amount ??
    (op.data as Record<string, unknown> | undefined)?.amount ??
    (op as { amount?: unknown }).amount;
  const parsed = parseAtomic(raw);
  if (parsed <= 0n) return null;
  const decimalsRaw = Number(
    props.normalizedDecimals ??
      (op.data as Record<string, unknown> | undefined)?.decimals ??
      payload.decimals ??
      8,
  );
  const decimals = Number.isFinite(decimalsRaw) && decimalsRaw >= 0 && decimalsRaw <= 36 ? decimalsRaw : 8;
  return { amount: parsed, decimals };
}

/**
 * Convert a Scan operation into wei-equivalent. Fail-closed to 0n — never 137 ETH.
 * Prefers token amount (Wormhole 8-decimal normalized for ETH-like), else USD / oracle.
 */
export function transferValueWei(op: Record<string, unknown>, ethUsd = ETH_USD_ORACLE): bigint {
  const token = pickTokenAmount(op);
  const symbol = String(
    (op.data as Record<string, unknown> | undefined)?.symbol ??
      ((op.content as Record<string, unknown> | undefined)?.payload as Record<string, unknown> | undefined)
        ?.symbol ??
      "",
  ).toUpperCase();
  const ethLike = !symbol || symbol === "ETH" || symbol === "WETH" || symbol === "WEETH";

  if (token && ethLike) {
    if (token.decimals === 18) return token.amount;
    if (token.decimals < 18) return token.amount * 10n ** BigInt(18 - token.decimals);
    return token.amount / 10n ** BigInt(token.decimals - 18);
  }

  const usd = pickUsdAmount(op);
  if (usd != null && ethUsd > 0) {
    const wei = BigInt(Math.floor((usd / ethUsd) * 1e18));
    return wei > 0n ? wei : 0n;
  }

  if (token) {
    return 0n;
  }
  return 0n;
}

export function unwrapOperationsPayload(json: unknown): Record<string, unknown>[] {
  if (Array.isArray(json)) return json.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  if (!json || typeof json !== "object") return [];
  const obj = json as Record<string, unknown>;
  for (const key of ["operations", "data", "operationsList"]) {
    const v = obj[key];
    if (Array.isArray(v)) return v.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  }
  return [];
}

export function parseScanOperation(
  op: Record<string, unknown>,
  redeemCost: bigint,
  ethUsd = ETH_USD_ORACLE,
): HorizonCandidate {
  const content = (op.content ?? {}) as Record<string, unknown>;
  const props = (content.standarizedProperties ??
    content.standardizedProperties ??
    {}) as Record<string, unknown>;
  const payload = (content.payload ?? {}) as Record<string, unknown>;
  const source = (op.sourceChain ?? {}) as Record<string, unknown>;
  const target = (op.targetChain ?? {}) as Record<string, unknown>;
  const emitterObj = op.emitterAddress as Record<string, unknown> | string | undefined;
  const emitter =
    (typeof emitterObj === "object" && emitterObj
      ? String(emitterObj.native ?? emitterObj.hex ?? "")
      : String(emitterObj ?? op.emitter ?? "")) ||
    String(props.fromAddress ?? source.from ?? payload.fromAddress ?? "");
  const recipient = String(
    props.toAddress ?? target.to ?? payload.to ?? payload.recipient ?? op.toAddress ?? "",
  );
  const fromAddress = String(props.fromAddress ?? source.from ?? payload.fromAddress ?? "");
  const id = String(op.id ?? `${emitter}:${op.sequence ?? "?"}`);
  const sourceChain = Number(op.emitterChain ?? op.sourceChain ?? source.chainId ?? props.fromChain);
  const targetChain = Number(op.targetChain ?? target.chainId ?? props.toChain);
  const symbol = String((op.data as Record<string, unknown> | undefined)?.symbol ?? payload.symbol ?? "") || null;

  return {
    id,
    emitter,
    recipient,
    fromAddress,
    sourceChain: Number.isFinite(sourceChain) ? sourceChain : null,
    targetChain: Number.isFinite(targetChain) ? targetChain : null,
    sequence: op.sequence != null ? String(op.sequence) : null,
    valueWei: transferValueWei(op, ethUsd),
    redeemCostWei: redeemCost,
    redeemed: isRedeemedOperation(op),
    attestationComplete: isAttestationComplete(op),
    portalWrapped: isPortalWrapped(op),
    tokenSymbol: symbol,
  };
}

export function countGovernorEnqueued(json: unknown): number {
  if (!json) return 0;
  if (Array.isArray(json)) {
    return json.reduce((n, row) => {
      if (row && typeof row === "object") {
        const vaas = (row as { vaas?: unknown }).vaas;
        if (Array.isArray(vaas)) return n + vaas.length;
      }
      return n + 1;
    }, 0);
  }
  if (typeof json === "object") {
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.data)) return countGovernorEnqueued(obj.data);
    if (Array.isArray(obj.vaas)) return obj.vaas.length;
    if (typeof obj.count === "number") return obj.count;
  }
  return 0;
}

export function buildAttractorMap(input: {
  sampled: HorizonCandidate[];
  governorEnqueuedCount: number;
  ethUsd?: number;
}): AttractorMap {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const unredeemed = input.sampled.filter((c) => !c.redeemed);
  const tail = unredeemed.filter((c) => {
    const s = scoreHorizon(c.valueWei, c.redeemCostWei);
    return s.onHorizon;
  });
  const tailWei = tail.reduce((n, c) => n + (c.valueWei > c.redeemCostWei ? c.valueWei - c.redeemCostWei : 0n), 0n);
  return {
    label: "inventory_only",
    harvestable: false,
    sampledOperations: input.sampled.length,
    unredeemedCount: unredeemed.length,
    horizonTailCount: tail.length,
    horizonTailValueWei: tailWei.toString(),
    horizonTailUsd: ethToUsd(weiToEthNumber(tailWei), ethUsd),
    governorEnqueuedCount: input.governorEnqueuedCount,
    note: "Public abandoned-dust aggregates (redeem-cost tail). inventory_only — not a stranger claim list, not harvestable.",
  };
}

export function serializeCandidate(c: HorizonCandidate, score: HorizonScore, rank?: number): Record<string, unknown> {
  return {
    id: c.id,
    rank: rank ?? null,
    emitter: c.emitter,
    recipient: c.recipient,
    sourceChain: c.sourceChain,
    targetChain: c.targetChain,
    sequence: c.sequence,
    valueWei: c.valueWei.toString(),
    valueEth: weiToEthNumber(c.valueWei),
    redeemCostWei: c.redeemCostWei.toString(),
    scoreWei: score.scoreWei.toString(),
    leftoverRatio: score.leftoverRatio,
    onHorizon: score.onHorizon,
    harvestClass: score.harvestClass,
    harvestable: score.harvestable,
    ownUnredeemed: score.ownUnredeemed,
    attractors: score.attractors,
    redeemed: c.redeemed,
    tokenSymbol: c.tokenSymbol,
    reason: score.reason,
  };
}

export function emptyHorizonStatus(input: {
  mode?: "dry-run" | "live";
  apiOk?: boolean;
  apiError?: string;
  redeemCostWei?: bigint;
  l1WeiPerGas?: bigint;
  gasSource?: "live" | "fallback" | "unavailable";
  updatedAt?: string;
  queriedAddresses?: string[];
  extraBlockers?: string[];
}): WormholeHorizonStatus {
  const failClosed = input.apiOk === false;
  return {
    kind: "wormhole-event-horizon",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.mode ?? "dry-run",
    heuristic: {
      eventHorizon: "redeem gas ≈ transfer value — leftovers just above that line are the edge cases",
      reverseEntropy: "rank by leftover/value (score/valueWei); keep score > 0 in the tail, plus own unredeemed of any size",
      strangeAttractor:
        "cluster unredeemed VAAs, incomplete attestations, Portal wrapped-asset dust, and OUR emitter sequence gaps",
      note: "Attractors / event-horizon are a ranking heuristic, not a new physics engine.",
    },
    rpc: { ethereum: ETHEREUM_RPC_DEFAULT, zksync: ZKSYNC_RPC_DEFAULT },
    api: {
      base: WORMHOLESCAN_API_DEFAULT,
      ok: input.apiOk ?? false,
      queriedAddresses: input.queriedAddresses ?? ownQueryAddresses(),
      failClosed,
      ...(input.apiError ? { error: input.apiError } : {}),
    },
    ownWallets: documentedOwnWallets(),
    liveGas: {
      l1WeiPerGas: (input.l1WeiPerGas ?? 0n).toString(),
      redeemGas: REDEEM_GAS_UNITS.toString(),
      redeemCostWei: (input.redeemCostWei ?? 0n).toString(),
      source: input.gasSource ?? "unavailable",
    },
    ownHarvestable: [],
    ownUnredeemed: [],
    ownOutboundUnredeemed: [],
    sequenceGaps: [],
    attractorMap: buildAttractorMap({ sampled: [], governorEnqueuedCount: 0 }),
    plannedRedeems: [],
    blockers: [
      ...(input.extraBlockers ?? []),
      ...(failClosed ? ["wormholescan_api_fail_closed"] : []),
    ],
    honesty: {
      ownUnredeemedFound: false,
      ownHarvestableFound: false,
      cannotFundCanonicalBooty: true,
      canonicalBootyEth: CANONICAL_BOOTY_ETH,
      canonicalBootyIsLedgerOnly: true,
      zkSyncDustWellIsDifferent: true,
      zkSyncLeftoverEth: ZKSYNC_L1_DUST_ETH,
      ethUsdOracle: ETH_USD_ORACLE,
      note: "Cannot fund 137 ETH from Wormhole dust we do not own. 0.00712 ETH leftover is zkSync/L1 dust, not Wormhole unless the API says so.",
    },
    note: failClosed
      ? "Arrr — Wormhole Scan is dark. Fail-closed, no invented booty."
      : "Arrr — no own unredeemed Wormhole dust on the horizon. Public tail is inventory_only.",
  };
}

export function buildHorizonStatus(input: {
  mode: "dry-run" | "live";
  ownOps: Record<string, unknown>[];
  publicOps?: Record<string, unknown>[];
  governorEnqueuedCount?: number;
  redeemCostWei: bigint;
  l1WeiPerGas: bigint;
  gasSource: "live" | "fallback" | "unavailable";
  apiOk: boolean;
  apiError?: string;
  queriedAddresses?: string[];
  live?: boolean;
  signerAddress?: string | null;
  vaaIdsPresent?: Set<string>;
  extraBlockers?: string[];
  updatedAt?: string;
  ethUsd?: number;
}): WormholeHorizonStatus {
  if (!input.apiOk) {
    return emptyHorizonStatus({
      mode: input.mode,
      apiOk: false,
      apiError: input.apiError ?? "wormholescan unavailable",
      redeemCostWei: input.redeemCostWei,
      l1WeiPerGas: input.l1WeiPerGas,
      gasSource: input.gasSource,
      updatedAt: input.updatedAt,
      queriedAddresses: input.queriedAddresses,
      extraBlockers: input.extraBlockers,
    });
  }

  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const ownCandidates = input.ownOps.map((op) => parseScanOperation(op, input.redeemCostWei, ethUsd));
  const publicCandidates = (input.publicOps ?? []).map((op) => parseScanOperation(op, input.redeemCostWei, ethUsd));
  const ranked = rankReverseEntropy(ownCandidates);

  const ownHarvestable = ranked.filter((r) => r.score.harvestable);
  const ownUnredeemed = ranked.filter((r) => r.score.ownUnredeemed);
  const ownOutbound = ranked.filter((r) => r.score.ownEmitter && !r.score.ownRecipient && !r.redeemed);

  const gaps = findOwnEmitterSequenceGaps(ownCandidates);
  const attractorMap = buildAttractorMap({
    sampled: publicCandidates,
    governorEnqueuedCount: input.governorEnqueuedCount ?? 0,
    ethUsd,
  });

  const plannedRedeems = ownHarvestable.map((c) =>
    planOwnRedeem(c, {
      live: !!input.live,
      signerAddress: input.signerAddress,
      vaaPresent: input.vaaIdsPresent?.has(c.id) ?? false,
    }),
  );

  const blockers = [
    ...(input.extraBlockers ?? []),
    ...plannedRedeems.filter((p) => p.blocker).map((p) => `${p.id}: ${p.blocker}`),
    ...gaps.map((g) => `own_emitter_gap ${g.role} ${g.emitter} missing ${g.missing.join(",")}`),
  ];

  const status = emptyHorizonStatus({
    mode: input.mode,
    apiOk: true,
    redeemCostWei: input.redeemCostWei,
    l1WeiPerGas: input.l1WeiPerGas,
    gasSource: input.gasSource,
    updatedAt: input.updatedAt,
    queriedAddresses: input.queriedAddresses,
  });

  status.ownHarvestable = ownHarvestable.map((c) => serializeCandidate(c, c.score, c.rank));
  status.ownUnredeemed = ownUnredeemed.map((c) => serializeCandidate(c, c.score, c.rank));
  status.ownOutboundUnredeemed = ownOutbound.map((c) => serializeCandidate(c, c.score, c.rank));
  status.sequenceGaps = gaps;
  status.attractorMap = attractorMap;
  status.plannedRedeems = plannedRedeems;
  status.blockers = [...new Set(blockers)];
  status.honesty = {
    ...status.honesty,
    ownUnredeemedFound: ownUnredeemed.length > 0,
    ownHarvestableFound: ownHarvestable.length > 0,
  };
  status.note = ownHarvestable.length
    ? `Arrr — ${ownHarvestable.length} own leftover(s) sit above the horizon. Dry-run unless VACUUM_LIVE/SWEEP and a VAA.`
    : ownUnredeemed.length
      ? "Arrr — own unredeemed VAAs exist but leftover ≤ live redeem fee, or they pay a stranger recipient."
      : "Arrr — no own unredeemed Wormhole dust on the horizon. Public tail is inventory_only. Cannot fund 137 ETH from dust we do not own.";

  return status;
}

export function serializeHorizonStatus(status: WormholeHorizonStatus): string {
  return `${JSON.stringify(status, null, 2)}\n`;
}

export {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  TREASURE_VAULT,
  WORMHOLE_ETHEREUM_CHAIN_ID,
  WORMHOLE_SOLANA_CHAIN_ID,
  WORMHOLE_TOKEN_BRIDGE_ETH,
};
