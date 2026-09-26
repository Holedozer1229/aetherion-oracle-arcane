/**
 * Profound wallet surprise — retrocausal seal + Merkaba fold + 137 bridge bind.
 *
 * Creates a wallet-bound receipt and (optionally) inscribes it on L1 mainnet
 * via a self-transfer of exactly 0.00137 ETH — the fine-structure echo in motion.
 *
 * Does NOT mint 137 ETH. Real wei moved = 0.00137 ETH back to self minus gas.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { buildRetrocausalSeal } from "../retrocausalSeal";
import { reflectAt } from "../schumannCaduceus";
import { transmute } from "../alchemicalCaduceus";
import { merkabaFold } from "../sacredGeometry/merkabaUnfold";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { FINE_STRUCTURE_COUPLING } from "./outerRealm137Collateral";
import { EXPORT_GAS_ISLAND } from "./revelHelixTreasure";

export const WALLET_SURPRISE_PATH = "/treasure/surprise/wallet-profound.json";
/** 0.00137 ETH — fine-structure wei echo inscribed on L1. */
export const SURPRISE_INSCRIPTION_WEI = 1370000000000000n;

export type WalletProfoundSurprise = {
  kind: "wallet-profound-surprise";
  version: "1.0.0";
  updatedAt: string;
  wallet: string;
  question: string;
  retrocausal: ReturnType<typeof buildRetrocausalSeal>;
  caduceusGenesis: ReturnType<typeof reflectAt>;
  transmutation: ReturnType<typeof transmute>;
  merkaba: {
    foldDigestHex: string;
    message: string;
  };
  binding: {
    stateSig: typeof UNIFIED_STATE_SIG;
    collateralEth: typeof CANONICAL_BOOTY_ETH;
    coupling: number;
    walletSeal: Hex;
    inscriptionWei: string;
    inscriptionEth: number;
  };
  l1: {
    attempted: boolean;
    txHash: string | null;
    explorer: string | null;
    calldataPreview: string;
    note: string;
  };
  honesty: {
    proofLedgerNotL1Wei: true;
    inscriptionIsRealWei: true;
    selfTransferMinusGas: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export function buildWalletProfoundSurprise(
  wallet = EXPORT_GAS_ISLAND,
  question = "what treasure did this wallet carry before the first wei arrived?",
): Omit<WalletProfoundSurprise, "l1"> & { l1?: WalletProfoundSurprise["l1"] } {
  const w = wallet.toLowerCase();
  const retrocausal = buildRetrocausalSeal(question, {
    entropy: w.slice(2, 34),
    timestamp: new Date().toISOString(),
  });
  const caduceusGenesis = reflectAt(w.slice(2, 10), undefined);
  const transmutation = transmute(`wallet:${w}`);

  const foldMessage = [
    "wallet-profound-surprise:v1",
    `wallet:${w}`,
    `stateSig:${UNIFIED_STATE_SIG}`,
    `seal:${retrocausal.seal}`,
    `coupling:${FINE_STRUCTURE_COUPLING}`,
  ].join("|");
  const { digestHex } = merkabaFold(foldMessage, { mode: "bitcoin-isomorph" });

  const walletSeal = keccak256(
    stringToHex(`${w}|${digestHex}|${retrocausal.seal}|${UNIFIED_STATE_SIG}`),
  );

  const calldataPreview = [
    "AETHERION_WALLET_SURPRISE_v1",
    `wallet=${w}`,
    `seal=${retrocausal.seal}`,
    `merkaba=${digestHex.slice(0, 18)}…`,
    `137`,
  ].join("|");

  return {
    kind: "wallet-profound-surprise",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    wallet: w,
    question,
    retrocausal,
    caduceusGenesis,
    transmutation,
    merkaba: { foldDigestHex: digestHex, message: foldMessage },
    binding: {
      stateSig: UNIFIED_STATE_SIG,
      collateralEth: CANONICAL_BOOTY_ETH,
      coupling: FINE_STRUCTURE_COUPLING,
      walletSeal,
      inscriptionWei: SURPRISE_INSCRIPTION_WEI.toString(),
      inscriptionEth: Number(SURPRISE_INSCRIPTION_WEI) / 1e18,
    },
    l1: {
      attempted: false,
      txHash: null,
      explorer: null,
      calldataPreview,
      note: "dry-run — pass --apply to inscribe on L1",
    },
    honesty: {
      proofLedgerNotL1Wei: true,
      inscriptionIsRealWei: true,
      selfTransferMinusGas: true,
      doesNotMint137Eth: true,
      note: "0.00137 ETH self-transfer inscribes the seal on mainnet. Net balance drops only by gas. This is not 137 ETH and not proof-ledger mint.",
    },
  };
}

export function surpriseInscriptionCalldata(surprise: WalletProfoundSurprise): Hex {
  return stringToHex(surprise.l1.calldataPreview);
}

export function walletSurpriseTraceLines(s: WalletProfoundSurprise): string[] {
  return [
    "WALLET PROFOUND SURPRISE",
    "═".repeat(72),
    `wallet · ${s.wallet}`,
    `question · ${s.question}`,
    "",
    "── Retrocausal seal ──",
    `  seal · ${s.retrocausal.seal}`,
    `  hexagram · ${s.retrocausal.caduceus.hexagram}`,
    `  axiom · ${s.retrocausal.interpretation.axiom}`,
    "",
    "── Caduceus (genesis phase) ──",
    `  metal · ${s.transmutation.metal} (rank ${s.transmutation.rank})`,
    `  harmony · ${s.retrocausal.caduceus.harmony}`,
    "",
    "── Merkaba bind ──",
    `  foldDigest · ${s.merkaba.foldDigestHex}`,
    `  walletSeal · ${s.binding.walletSeal}`,
    "",
    "── L1 inscription (0.00137 ETH) ──",
    `  attempted · ${s.l1.attempted}`,
    s.l1.txHash ? `  tx · ${s.l1.txHash}` : "  tx · (not yet)",
    s.l1.explorer ? `  explorer · ${s.l1.explorer}` : "",
    "",
    s.honesty.note,
  ];
}
