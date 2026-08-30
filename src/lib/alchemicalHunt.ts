/**
 * Alchemical Caduceus × Tetra-PoW Bitcoin hunt.
 *
 * One tip closes → three engines move together:
 *   1. Alchemy transmutes the tip (Solve et Coagula) — symbolic rank, no mint.
 *   2. Caduceus scores the speculative Schumann window (unsure, low confidence).
 *   3. Dual-secp Tetra rail builds the next-block coinbase (ledger EXCAL) AND
 *      runs a real Bitcoin double-SHA256 header hunt paying the same P2PKH.
 *
 * BTC reward is only claimed if a valid header is found and accepted.
 * Mainnet CPU odds ≈ 0; the try is still real. Submit stays dry-run by default.
 */

import { transmute, type Transmutation, TRANSMUTE_HONESTY } from "./alchemicalCaduceus";
import {
  GENESIS_BITS,
  MINE_HONESTY,
  attemptBitcoinBlock,
  attemptBitcoinBlockSync,
  type MineAttempt,
} from "./bitcoinBlockMine";
import { createDualKey, type DualKey } from "./caduceusChain";
import {
  RETROCAUSAL_HONESTY,
  fireNextBlockCoinbase,
  genesisTip,
  type NextBlockFire,
} from "./retrocausalBlockFire";
import {
  speculativeFireAtTip,
  type SpeculativeFire,
} from "./speculativeFireWindow";
import { BITCOIN_GENESIS_TXID } from "./skyntBitcoinWitness";

export const HUNT_HONESTY =
  "Caduceus + alchemy + Tetra-PoW orchestrate one hunt: alchemical rank and Schumann window advise; dual-secp coinbase is first-tx of next Tetra block; Bitcoin header PoW is attempted for real against tip bits. Mainnet CPU find ≈ impossible; no reward claimed without a valid accepted header. Submit dry-run by default.";

export type AlchemicalHunt = {
  kind: "alchemical-caduceus-tetra-btc-hunt";
  alchemy: Transmutation;
  speculative: SpeculativeFire["speculative"];
  tetraNext: NextBlockFire;
  bitcoin: MineAttempt;
  dualKey: DualKey;
  honesty: {
    orchestratedByCaduceusAlchemyTetra: true;
    btcRewardOnlyIfFound: true;
    alchemyMintsNothing: true;
    note: typeof HUNT_HONESTY;
  };
};

function assemble(
  dualKey: DualKey,
  bitcoin: MineAttempt,
): AlchemicalHunt {
  const tip = bitcoin.tip;
  const word = tip.hash.slice(0, 12) || "genesis";
  const alchemy = transmute(word);
  const speculative = speculativeFireAtTip(tip, Date.now(), dualKey);
  const tetraNext = fireNextBlockCoinbase(tip, dualKey);
  return {
    kind: "alchemical-caduceus-tetra-btc-hunt",
    alchemy,
    speculative: speculative.speculative,
    tetraNext,
    bitcoin,
    dualKey,
    honesty: {
      orchestratedByCaduceusAlchemyTetra: true,
      btcRewardOnlyIfFound: true,
      alchemyMintsNothing: true,
      note: `${HUNT_HONESTY} ${MINE_HONESTY} ${TRANSMUTE_HONESTY} ${RETROCAUSAL_HONESTY}`,
    },
  };
}

/** Live tip hunt (async). */
export async function runAlchemicalHunt(p?: {
  maxHashes?: number;
  bitsOverride?: number;
  liveSubmit?: boolean;
  rpcUrl?: string;
}): Promise<AlchemicalHunt> {
  const dualKey = createDualKey();
  const bitcoin = await attemptBitcoinBlock({
    dualKey,
    maxHashes: p?.maxHashes ?? 50_000,
    bitsOverride: p?.bitsOverride,
    liveSubmit: p?.liveSubmit,
    rpcUrl: p?.rpcUrl,
  });
  return assemble(dualKey, bitcoin);
}

/**
 * Sync hunt for Caduceus agent — genesis tip + optional easy bits for a demo find,
 * or GENESIS_BITS for a real-shaped try without network.
 */
export function runAlchemicalHuntSync(p?: {
  maxHashes?: number;
  /** Default: easy demo bits so the stack can show a found header; pass GENESIS_BITS for harder try. */
  bitsOverride?: number;
}): AlchemicalHunt {
  const dualKey = createDualKey();
  const tip = genesisTip();
  const bitcoin = attemptBitcoinBlockSync({
    dualKey,
    maxHashes: p?.maxHashes ?? 8_000,
    bitsOverride: p?.bitsOverride ?? 0x1f00ffff,
    meta: { tip, bits: p?.bitsOverride ?? GENESIS_BITS, prevHash: BITCOIN_GENESIS_TXID },
  });
  return assemble(dualKey, bitcoin);
}

export function summarizeHunt(h: AlchemicalHunt): string {
  const btc = h.bitcoin.found
    ? `FOUND header ${h.bitcoin.header?.hash} — submitblock ready (dry-run unless live). Reward ${Number(h.bitcoin.coinbase.valueSats) / 1e8} BTC to ${h.bitcoin.coinbase.minerAddress}`
    : `tried ${h.bitcoin.hashesTried} hashes at bits 0x${h.bitcoin.bits.toString(16)} — no find (expected on mainnet CPU)`;
  return [
    `Hunt tip ${h.bitcoin.tip.height} (${h.bitcoin.tip.source}) → next h${h.bitcoin.height}.`,
    `Alchemy: ${h.alchemy.primaMateria} → ${h.alchemy.metal} (rank ${h.alchemy.rank}/7) · ${h.alchemy.stages.map((s) => s.stage).join("→")}.`,
    `Schumann window: ${h.speculative.inWindow ? "OPEN" : "closed"} (unsure, low confidence).`,
    `Tetra first-tx: ${h.tetraNext.coinbase.rewardExcal} EXCAL to ${h.tetraNext.coinbase.minerAddress}.`,
    `BTC: ${btc}.`,
    HUNT_HONESTY,
  ].join(" ");
}
