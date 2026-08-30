/**
 * Origin surprise seal — knots four guests you already host.
 * The reveal is the reward rhyme (50), not a peg and not a sweep.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { reflect } from "./quantumCaduceus";
import { hashStr } from "./aetherionV4";
import { MAJOR_CARDS } from "@/data/tarotCards";
import { COMPRESSED_PUBKEY } from "./eip7949Excal";
import { L1_WETH } from "./eipUruuBridgeClaim";
import { buildSkyntChainFingerprint } from "./skyntChainFingerprint";
import {
  SATOSHI_GENESIS_ADDRESS,
  SATOSHI_GENESIS_TXID,
  SATOSHI_TIMES,
  TETRA_REWARD,
  satoshiAttestation,
} from "./tetraPow";
import { WETH_WRAP_STATUS } from "./wrapLive";

export const SURPRISE_PATH = "/surprise";
export const BITCOIN_GENESIS_SUBSIDY = 50;
/** Public coinbase pubkey from Bitcoin block 0 — not a private key. */
export const SATOSHI_JUICE_PUBLIC = COMPRESSED_PUBKEY;
export const SURPRISE_RHYME =
  "Bitcoin genesis paid 50 BTC. Tetra-PoW pays 50 EXCAL. Same number. Different universe. Echo, not a peg.";
export const SATOSHI_JUICE_NOTE =
  "The juice is the Bitcoin genesis coinbase compressed pubkey — public since block 0. Not a private key. This host does not hold Satoshi keys and will not sweep 1A1zP1….";
export const GENESIS_UNSPENDABLE_NOTE =
  "The real surprise: the genesis 50 BTC is unspendable by consensus. Satoshi's original client never added the block-0 coinbase to the spendable set, and every node since inherits that. Even the private key cannot move it. The sweep is not just refused here — Bitcoin itself refuses it.";

/** mempool.space address stats — CORS-open, read-only. */
export const GENESIS_TRIBUTE_API =
  "https://mempool.space/api/address/1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa";

export type GenesisTribute = {
  receivedBtc: number;
  deposits: number;
  txCount: number;
  spentOutputs: number;
};

/** Live tribute probe. Returns null on any failure — the page stays honest without it. */
export async function fetchGenesisTribute(): Promise<GenesisTribute | null> {
  try {
    const res = await fetch(GENESIS_TRIBUTE_API);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chain_stats?: {
        funded_txo_sum?: number;
        funded_txo_count?: number;
        spent_txo_count?: number;
        tx_count?: number;
      };
    };
    const c = json.chain_stats;
    if (!c || typeof c.funded_txo_sum !== "number") return null;
    return {
      receivedBtc: c.funded_txo_sum / 1e8,
      deposits: c.funded_txo_count ?? 0,
      txCount: c.tx_count ?? 0,
      spentOutputs: c.spent_txo_count ?? 0,
    };
  } catch {
    return null;
  }
}

export type SurpriseSeal = {
  kind: "surprise-seal";
  version: "1.0.0";
  seal: string;
  card: string;
  caduceus: { state: string; hexagram: string; harmony: number };
  guests: {
    satoshi: typeof SATOSHI_GENESIS_ADDRESS;
    txid: typeof SATOSHI_GENESIS_TXID;
    times: typeof SATOSHI_TIMES;
    juicePublic: typeof SATOSHI_JUICE_PUBLIC;
    weth: typeof L1_WETH;
    wethStatus: typeof WETH_WRAP_STATUS;
    skyntEvm: string;
  };
  rhyme: {
    btcGenesisSubsidy: typeof BITCOIN_GENESIS_SUBSIDY;
    tetraReward: typeof TETRA_REWARD;
    note: typeof SURPRISE_RHYME;
  };
  honesty: {
    neverSweep: true;
    notOneToOneBtc: true;
    doesNotMint137Eth: true;
    noPrivateKeys: true;
    publicPubkeyIsNotAPrivateKey: true;
    genesisCoinbaseUnspendableByConsensus: true;
    note: string;
  };
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildSurpriseSeal(seed = "surprise me"): SurpriseSeal {
  const satoshi = satoshiAttestation();
  const skynt = buildSkyntChainFingerprint();
  const reading = reflect("surprise");
  const card = MAJOR_CARDS[hashStr(seed) % MAJOR_CARDS.length]!;
  const knot = [
    SATOSHI_GENESIS_TXID,
    SATOSHI_GENESIS_ADDRESS,
    SATOSHI_JUICE_PUBLIC,
    L1_WETH,
    skynt.encodings.evm,
    String(TETRA_REWARD),
    String(BITCOIN_GENESIS_SUBSIDY),
    SATOSHI_TIMES,
    "juice-is-public-not-private",
    "genesis-coinbase-unspendable-by-consensus",
    seed,
  ].join("|");
  return {
    kind: "surprise-seal",
    version: "1.0.0",
    seal: toHex(sha256(new TextEncoder().encode(knot))),
    card: card.name,
    caduceus: {
      state: reading.higher.aetherion.state,
      hexagram: reading.higher.aetherion.hexagram.name,
      harmony: Number(reading.combinedHarmony.toFixed(4)),
    },
    guests: {
      satoshi: SATOSHI_GENESIS_ADDRESS,
      txid: SATOSHI_GENESIS_TXID,
      times: SATOSHI_TIMES,
      juicePublic: SATOSHI_JUICE_PUBLIC,
      weth: L1_WETH,
      wethStatus: WETH_WRAP_STATUS,
      skyntEvm: skynt.encodings.evm,
    },
    rhyme: {
      btcGenesisSubsidy: BITCOIN_GENESIS_SUBSIDY,
      tetraReward: TETRA_REWARD,
      note: SURPRISE_RHYME,
    },
    honesty: {
      neverSweep: true,
      notOneToOneBtc: true,
      doesNotMint137Eth: true,
      noPrivateKeys: true,
      publicPubkeyIsNotAPrivateKey: true,
      genesisCoinbaseUnspendableByConsensus: true,
      note: `${satoshi.note} ${SURPRISE_RHYME} ${SATOSHI_JUICE_NOTE} ${GENESIS_UNSPENDABLE_NOTE}`,
    },
  };
}
