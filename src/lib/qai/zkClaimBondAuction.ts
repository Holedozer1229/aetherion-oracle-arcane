/**
 * ZK Claim-Bond & Decentralized Underwriter Auction Engine.
 *
 * Facilitates the underwriting and release of the canonical 137.190325 ETH
 * proof-ledger claim through an on-chain Dutch auction and downloadable draft mechanism.
 *
 * Honesty & Architecture Rules:
 *   - The 137 ETH remains proof-ledger only until an underwriter supplies counterparty liquidity.
 *   - Swap requests and bond underwriting bids are generated as local downloadable drafts
 *     until an explicit on-chain delivery destination is supplied; never implies successful submission.
 *   - Verifiers and helper functions are browser-only and read-only.
 */

import { formatEther, parseEther, isAddress, isHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import { skyntPublicInputBinding } from "./starknetClaimEvidence";

export const ZK_CLAIM_BOND_AUCTION_KIND = "zk-claim-bond-auction";
export const ZK_CLAIM_BOND_AUCTION_VERSION = "1.0.0";
export const ZK_CLAIM_BOND_AUCTION_PATH = "/treasure/zk-claim-bond-auction.json";

export const CANONICAL_BOOTY_WEI = "137190325000000000000";
export const CANONICAL_LOCK_COMMITMENT: Hex = "0x15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794";
export const CANONICAL_TRACE_ROOT: Hex = "0x1078273c1d53844dbd884e219317da238da56586c40a55fd504d5b401778ffe4";
export const CANONICAL_CLAIM_NONCE = 1814332222;

export const DEFAULT_AUCTION_DURATION_SECONDS = 7 * 24 * 3600; // 7 days
export const DEFAULT_START_PRICE_WEI = parseEther("137.190325"); // Par value (0% discount)
export const DEFAULT_FLOOR_PRICE_WEI = parseEther("109.75226");  // 20% discount

export const UNDERWRITER_AUCTION_HONESTY =
  "The 137.190325 ETH is proof-ledger title only. This auction allows external underwriters to provide live liquidity in exchange for the cryptographic claim bond. Generating a draft does not execute a trade or broadcast on-chain.";

export type ZkClaimBondTerms = {
  canonicalBootyWei: string;
  canonicalBootyEth: number;
  expectedStateSig: Hex;
  lockCommitment: Hex;
  traceRoot: Hex;
  claimNonce: number;
  proverTreasury: string;
  startPriceWei: string;
  floorPriceWei: string;
  auctionStartTime: number;
  auctionDurationSeconds: number;
};

export type ZkClaimBondDraft = {
  kind: "zk-claim-bond-draft";
  version: "1.0.0";
  draftId: string;
  generatedAt: string;
  underwriterAddress: string;
  clearingPriceWei: string;
  clearingPriceEth: number;
  parValueEth: number;
  discountBps: number;
  effectiveYieldPercent: number;
  terms: ZkClaimBondTerms;
  calldata: Hex;
  status: "DRAFT_LOCAL";
  isBroadcastingSimulated: false;
  notes: string[];
};

export type ZkClaimBondArtifact = {
  kind: typeof ZK_CLAIM_BOND_AUCTION_KIND;
  version: typeof ZK_CLAIM_BOND_AUCTION_VERSION;
  generatedAt: string;
  honesty: string;
  spendable: false;
  verdict: "AUCTION_ACTIVE" | "AUCTION_SETTLED";
  canonicalBootyEth: number;
  canonicalBootyWei: string;
  currentClearingPriceWei: string;
  currentClearingPriceEth: number;
  currentDiscountBps: number;
  currentYieldPercent: number;
  publicInputs: {
    stateSig: Hex;
    lockCommitment: Hex;
    traceRoot: Hex;
    nonce: number;
    vault: string;
    publicInputBinding: Hex;
  };
  auctionTerms: ZkClaimBondTerms;
  downloadableDraftTemplate: {
    ready: true;
    instructions: string;
    suggestedUnderwriterAddress: string;
  };
};

/**
 * Computes current Dutch auction clearing price in wei based on linear decay from start to floor.
 */
export function calculateDutchAuctionPrice(params: {
  startPriceWei: bigint;
  floorPriceWei: bigint;
  auctionStartTime: number;
  auctionDurationSeconds: number;
  currentTime?: number;
}): bigint {
  const { startPriceWei, floorPriceWei, auctionStartTime, auctionDurationSeconds } = params;
  const now = params.currentTime ?? Math.floor(Date.now() / 1000);

  if (startPriceWei < floorPriceWei) {
    throw new Error("startPriceWei cannot be less than floorPriceWei");
  }
  if (auctionDurationSeconds <= 0) {
    throw new Error("auctionDurationSeconds must be positive");
  }

  const elapsed = Math.max(0, now - auctionStartTime);
  if (elapsed >= auctionDurationSeconds) {
    return floorPriceWei;
  }

  const priceDrop = ((startPriceWei - floorPriceWei) * BigInt(elapsed)) / BigInt(auctionDurationSeconds);
  return startPriceWei - priceDrop;
}

/**
 * Computes underwriter discount basis points (bps) and annualized/effective yield percent.
 */
export function calculateUnderwriterYield(
  clearingPriceWei: bigint,
  canonicalBootyWei: bigint = BigInt(CANONICAL_BOOTY_WEI),
): { discountBps: number; yieldPercent: number } {
  if (canonicalBootyWei <= 0n) return { discountBps: 0, yieldPercent: 0 };
  if (clearingPriceWei >= canonicalBootyWei) return { discountBps: 0, yieldPercent: 0 };

  const diff = canonicalBootyWei - clearingPriceWei;
  const discountBps = Number((diff * 10000n) / canonicalBootyWei);
  const yieldPercent = Number((diff * 10000n) / clearingPriceWei) / 100;

  return { discountBps, yieldPercent };
}

/**
 * Prepares an underwriter bid and claim-bond request as a local downloadable draft.
 * Conforms strictly to architecture rule: "Prepare swap requests as local downloadable drafts until an explicit delivery destination is supplied; never imply successful submission."
 */
export function generateZkClaimBondDraft(params: {
  underwriterAddress: string;
  customBidWei?: bigint;
  currentTime?: number;
  proverTreasury?: string;
  auctionStartTime?: number;
  auctionDurationSeconds?: number;
}): ZkClaimBondDraft {
  const { underwriterAddress } = params;

  if (!isAddress(underwriterAddress)) {
    throw new Error(`Invalid underwriter address: ${underwriterAddress}`);
  }

  const treasury = params.proverTreasury ?? TREASURE_VAULT;
  const startWei = DEFAULT_START_PRICE_WEI;
  const floorWei = DEFAULT_FLOOR_PRICE_WEI;
  const startTime = params.auctionStartTime ?? Math.floor(Date.now() / 1000);
  const duration = params.auctionDurationSeconds ?? DEFAULT_AUCTION_DURATION_SECONDS;

  const currentPriceWei = calculateDutchAuctionPrice({
    startPriceWei: startWei,
    floorPriceWei: floorWei,
    auctionStartTime: startTime,
    auctionDurationSeconds: duration,
    currentTime: params.currentTime,
  });

  const bidWei = params.customBidWei ?? currentPriceWei;
  if (bidWei < floorWei) {
    throw new Error(`Bid ${formatEther(bidWei)} ETH is below floor price ${formatEther(floorWei)} ETH`);
  }

  const { discountBps, yieldPercent } = calculateUnderwriterYield(bidWei, BigInt(CANONICAL_BOOTY_WEI));

  // Function signature: underwriteBond() -> 0x8146747d
  const calldata: Hex = "0x8146747d";

  const terms: ZkClaimBondTerms = {
    canonicalBootyWei: CANONICAL_BOOTY_WEI,
    canonicalBootyEth: CANONICAL_BOOTY_ETH,
    expectedStateSig: UNIFIED_STATE_SIG as Hex,
    lockCommitment: CANONICAL_LOCK_COMMITMENT,
    traceRoot: CANONICAL_TRACE_ROOT,
    claimNonce: CANONICAL_CLAIM_NONCE,
    proverTreasury: treasury,
    startPriceWei: startWei.toString(),
    floorPriceWei: floorWei.toString(),
    auctionStartTime: startTime,
    auctionDurationSeconds: duration,
  };

  const draftId = `draft-zk-bond-${Date.now().toString(36)}-${underwriterAddress.slice(2, 8)}`;

  return {
    kind: "zk-claim-bond-draft",
    version: "1.0.0",
    draftId,
    generatedAt: new Date().toISOString(),
    underwriterAddress,
    clearingPriceWei: bidWei.toString(),
    clearingPriceEth: Number(formatEther(bidWei)),
    parValueEth: CANONICAL_BOOTY_ETH,
    discountBps,
    effectiveYieldPercent: yieldPercent,
    terms,
    calldata,
    status: "DRAFT_LOCAL",
    isBroadcastingSimulated: false,
    notes: [
      UNDERWRITER_AUCTION_HONESTY,
      "This is a local downloadable draft. No signature or broadcast has occurred.",
      `Underwrite provides ${formatEther(bidWei)} ETH in exchange for title to ${CANONICAL_BOOTY_ETH} ETH proof-ledger lock.`,
    ],
  };
}

/**
 * Assembles the full ZK claim-bond underwriter auction artifact.
 */
export function buildZkClaimBondArtifact(params?: {
  currentTime?: number;
  auctionStartTime?: number;
  auctionDurationSeconds?: number;
  proverTreasury?: string;
}): ZkClaimBondArtifact {
  const treasury = params?.proverTreasury ?? TREASURE_VAULT;
  const startTime = params?.auctionStartTime ?? Math.floor(Date.now() / 1000) - 3600; // 1 hour elapsed by default
  const duration = params?.auctionDurationSeconds ?? DEFAULT_AUCTION_DURATION_SECONDS;

  const currentPriceWei = calculateDutchAuctionPrice({
    startPriceWei: DEFAULT_START_PRICE_WEI,
    floorPriceWei: DEFAULT_FLOOR_PRICE_WEI,
    auctionStartTime: startTime,
    auctionDurationSeconds: duration,
    currentTime: params?.currentTime,
  });

  const { discountBps, yieldPercent } = calculateUnderwriterYield(currentPriceWei, BigInt(CANONICAL_BOOTY_WEI));

  const binding = skyntPublicInputBinding({
    stateSig: UNIFIED_STATE_SIG as Hex,
    lockCommitment: CANONICAL_LOCK_COMMITMENT,
    bootyWei: CANONICAL_BOOTY_WEI,
    traceRoot: CANONICAL_TRACE_ROOT,
    nonce: CANONICAL_CLAIM_NONCE,
  });

  const terms: ZkClaimBondTerms = {
    canonicalBootyWei: CANONICAL_BOOTY_WEI,
    canonicalBootyEth: CANONICAL_BOOTY_ETH,
    expectedStateSig: UNIFIED_STATE_SIG as Hex,
    lockCommitment: CANONICAL_LOCK_COMMITMENT,
    traceRoot: CANONICAL_TRACE_ROOT,
    claimNonce: CANONICAL_CLAIM_NONCE,
    proverTreasury: treasury,
    startPriceWei: DEFAULT_START_PRICE_WEI.toString(),
    floorPriceWei: DEFAULT_FLOOR_PRICE_WEI.toString(),
    auctionStartTime: startTime,
    auctionDurationSeconds: duration,
  };

  return {
    kind: ZK_CLAIM_BOND_AUCTION_KIND,
    version: ZK_CLAIM_BOND_AUCTION_VERSION,
    generatedAt: new Date().toISOString(),
    honesty: UNDERWRITER_AUCTION_HONESTY,
    spendable: false,
    verdict: "AUCTION_ACTIVE",
    canonicalBootyEth: CANONICAL_BOOTY_ETH,
    canonicalBootyWei: CANONICAL_BOOTY_WEI,
    currentClearingPriceWei: currentPriceWei.toString(),
    currentClearingPriceEth: Number(formatEther(currentPriceWei)),
    currentDiscountBps: discountBps,
    currentYieldPercent: yieldPercent,
    publicInputs: {
      stateSig: UNIFIED_STATE_SIG as Hex,
      lockCommitment: CANONICAL_LOCK_COMMITMENT,
      traceRoot: CANONICAL_TRACE_ROOT,
      nonce: CANONICAL_CLAIM_NONCE,
      vault: treasury,
      publicInputBinding: binding,
    },
    auctionTerms: terms,
    downloadableDraftTemplate: {
      ready: true,
      instructions: "Generate and download a localized underwrite bid draft using generateZkClaimBondDraft().",
      suggestedUnderwriterAddress: "0x0000000000000000000000000000000000000000",
    },
  };
}
