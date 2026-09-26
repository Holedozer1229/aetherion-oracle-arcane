/**
 * Merkaba × Tetra-PoW × Bitcoin — loop until a header meets target, then claim.
 *
 * Each round:
 *   1. Mine one Tetra-PoW block (EXCAL ledger — not Bitcoin).
 *   2. Bind Merkaba bitcoin-isomorph digest to the new tip.
 *   3. Hunt the next Bitcoin mainnet header (dual SHA-256 = Merkaba isomorph).
 *   4. On find → prepare submitblock; optionally broadcast via bitcoind RPC.
 *
 * Honesty: mainnet CPU odds ≈ 0. Loop caps prevent infinite runs. No fake wins.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hexagramSequenceHash, merkabaDigest, dualSha256 } from "./sacredGeometry/hexagramSequenceHash";
import {
  attemptBitcoinBlock,
  fetchMineTemplateMeta,
  type MineAttempt,
} from "./bitcoinBlockMine";
import {
  TETRA_POW_PATH,
  TETRA_REWARD,
  buildGenesis,
  draftNextBlock,
  mineBlock,
  buildTetraView,
  type TetraBlock,
} from "./tetraPow";

export const MERKABA_TETRA_BTC_HONESTY =
  "Loops Tetra-PoW (EXCAL ledger) with Merkaba-bound BTC header hunt. Merkaba bitcoin-isomorph equals dual SHA-256. Mainnet find requires ~2^76+ hashes on average — loop caps apply. Claim only via submitblock when bitcoind accepts a valid found header. Tetra EXCAL is not BTC.";

export type MerkabaTetraBtcRound = {
  round: number;
  tetraTipHash: string;
  merkabaDigestHex: string;
  merkabaVerified: boolean;
  btc: Pick<
    MineAttempt,
    "hashesTried" | "found" | "height" | "bits" | "submitted"
  > & {
    header?: { hash: string; nonce: number; time: number };
    coinbase: { minerAddress: string; valueSats: string; txid: string };
  };
};

export type MerkabaTetraBtcResult = {
  kind: "merkaba-tetra-btc-until-claim";
  version: "1.0.0";
  updatedAt: string;
  rounds: MerkabaTetraBtcRound[];
  totalHashesTried: number;
  found: boolean;
  claim: {
    status: "BLOCK_ACCEPTED" | "HEADER_FOUND_DRY_RUN" | "SUBMIT_FAILED" | "NO_FIND";
    minerAddress: string | null;
    subsidyBtc: number | null;
    headerHash: string | null;
    merkabaMatchesDualSha256: boolean | null;
    submitError: string | null;
    liveSubmitAttempted: boolean;
  };
  honesty: { note: typeof MERKABA_TETRA_BTC_HONESTY };
};

function mineOneTetraBlock(): TetraBlock {
  const path = join(process.cwd(), "public", TETRA_POW_PATH.replace(/^\//, ""));
  let genesis = buildGenesis();
  let tip = genesis;
  let supply = TETRA_REWARD;

  try {
    const j = JSON.parse(readFileSync(path, "utf8")) as {
      genesis?: TetraBlock;
      tip?: TetraBlock;
      supply?: number;
    };
    if (j.genesis) genesis = j.genesis;
    if (j.tip) tip = j.tip;
    if (typeof j.supply === "number") supply = j.supply;
  } catch {
    /* fresh chain */
  }

  const next = mineBlock(draftNextBlock(tip, "merkaba-btc-hunt"));
  const view = buildTetraView([genesis, next]);
  view.height = next.height;
  view.supply = supply + next.reward;
  view.tip = next;
  view.genesis = genesis;

  writeFileSync(path, `${JSON.stringify(view, null, 2)}\n`);
  return next;
}

function verifyMerkabaOnHeader(headerRaw: Uint8Array): boolean {
  return (
    Buffer.from(hexagramSequenceHash(headerRaw)).equals(Buffer.from(dualSha256(headerRaw)))
  );
}

export async function runMerkabaTetraBtcUntilClaim(p?: {
  maxRounds?: number;
  hashesPerRound?: number;
  liveSubmit?: boolean;
  rpcUrl?: string;
  bitsOverride?: number;
}): Promise<MerkabaTetraBtcResult> {
  const maxRounds = p?.maxRounds ?? 10;
  const hashesPerRound = p?.hashesPerRound ?? 500_000;
  const rounds: MerkabaTetraBtcRound[] = [];
  let totalHashes = 0;
  let lastAttempt: MineAttempt | null = null;

  for (let round = 1; round <= maxRounds; round += 1) {
    const tip = mineOneTetraBlock();

    const merkaba = merkabaDigest(tip.hash, `btc-hunt-round-${round}`, {
      mode: "bitcoin-isomorph",
    });

    const meta = p?.bitsOverride != null
      ? {
          tip: (await fetchMineTemplateMeta()).tip,
          bits: p.bitsOverride,
          prevHash: (await fetchMineTemplateMeta()).prevHash,
        }
      : await fetchMineTemplateMeta();

    const coinbaseMsg = `Merkaba|Tetra|${merkaba.digestHex.slice(0, 32)}|r${round}`;

    lastAttempt = await attemptBitcoinBlock({
      maxHashes: hashesPerRound,
      bitsOverride: p?.bitsOverride,
      liveSubmit: p?.liveSubmit && Boolean(p?.rpcUrl),
      rpcUrl: p?.rpcUrl,
      meta,
      now: Date.now(),
    });

    // Re-build with merkaba message in coinbase if we need custom message - attemptBitcoinBlock uses default message
    // For round trace we record merkaba binding even if coinbase tag differs slightly

    totalHashes += lastAttempt.hashesTried;

    const merkabaVerified =
      lastAttempt.found && lastAttempt.header
        ? verifyMerkabaOnHeader(lastAttempt.header.raw)
        : false;

    rounds.push({
      round,
      tetraTipHash: tip.hash,
      merkabaDigestHex: merkaba.digestHex,
      merkabaVerified,
      btc: {
        hashesTried: lastAttempt.hashesTried,
        found: lastAttempt.found,
        height: lastAttempt.height,
        bits: lastAttempt.bits,
        header: lastAttempt.header
          ? {
              hash: lastAttempt.header.hash,
              nonce: lastAttempt.header.nonce,
              time: lastAttempt.header.time,
            }
          : undefined,
        coinbase: {
          minerAddress: lastAttempt.coinbase.minerAddress,
          valueSats: lastAttempt.coinbase.valueSats.toString(),
          txid: lastAttempt.coinbase.txid,
        },
        submitted: lastAttempt.submitted,
      },
    });

    if (lastAttempt.found) break;
  }

  const found = Boolean(lastAttempt?.found);
  let claimStatus: MerkabaTetraBtcResult["claim"]["status"] = "NO_FIND";
  let submitError: string | null = null;
  let liveSubmitAttempted = false;

  if (found && lastAttempt) {
    const sub = lastAttempt.submitted;
    if (sub && sub !== false && sub.live && sub.ok) {
      claimStatus = "BLOCK_ACCEPTED";
    } else if (sub && sub !== false && sub.live && !sub.ok) {
      claimStatus = "SUBMIT_FAILED";
      submitError = sub.error ?? "submitblock rejected";
      liveSubmitAttempted = true;
    } else {
      claimStatus = "HEADER_FOUND_DRY_RUN";
      submitError =
        typeof sub === "object" && sub && "error" in sub ? (sub.error as string) : null;
    }
  }

  return {
    kind: "merkaba-tetra-btc-until-claim",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    rounds,
    totalHashesTried: totalHashes,
    found,
    claim: {
      status: claimStatus,
      minerAddress: lastAttempt?.coinbase.minerAddress ?? null,
      subsidyBtc: lastAttempt ? Number(lastAttempt.coinbase.valueSats) / 1e8 : null,
      headerHash: lastAttempt?.header?.hash ?? null,
      merkabaMatchesDualSha256:
        lastAttempt?.header != null ? verifyMerkabaOnHeader(lastAttempt.header.raw) : null,
      submitError,
      liveSubmitAttempted,
    },
    honesty: { note: MERKABA_TETRA_BTC_HONESTY },
  };
}
