/**
 * Pirate treasure proofs → rollup deploy capital.
 * Arrr — verified booty from Davy Jones locker, Wormhole VAAs, and zkURRU treasure maps.
 */

/** Original vault — zkSync dust locked without original private key. */
export const LEGACY_TREASURE_VAULT = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";
/** Backward-compatible alias — historical proofs reference this address. */
export const TREASURE_VAULT = LEGACY_TREASURE_VAULT;
export const ROLLUP_SOL_BUDGET = 3;
export const MAINNET_MIN_PROGRAM_SOL = 5;
export const ETH_USD_ORACLE = 2500;
export const SOL_USD_ORACLE = 150;

/** Canonical Davy Jones booty in wei — captain's cut + mainnet funding reference. */
export const CANONICAL_BOOTY_ETH = 137.190325;
export const CAPTAINS_CUT_PROFIT_WEI = BigInt(Math.floor(CANONICAL_BOOTY_ETH * 1e18));

/** SOL budget when converting full canonical booty at oracle rates (~2,286 SOL). */
export function solBudgetFromEthBooty(
  ethBooty = CANONICAL_BOOTY_ETH,
  ethUsd = ETH_USD_ORACLE,
  solUsd = SOL_USD_ORACLE,
): number {
  return Math.floor((ethBooty * ethUsd) / solUsd);
}

export const MAINNET_SOL_BUDGET = solBudgetFromEthBooty();

export type TreasureProofKind =
  | "davy_jones_receipt"
  | "stark_bridge"
  | "wormhole_vaa"
  | "layerzero_delivery"
  | "vaa_broadcast"
  | "claim_tx"
  | "unity_manifest"
  | "treasure_map"
  | "spectral_proof"
  | "genesis";

export type TreasureProof = {
  id: string;
  kind: TreasureProofKind;
  label: string;
  ethAmount: number;
  verified: boolean;
  guardians?: string[];
  href: string;
};

/** Canonical booty ledger — mirrors public/treasure/booty-manifest.json */
export const TREASURE_PROOFS: TreasureProof[] = [
  {
    id: "davy-jones-1b27d2f7",
    kind: "davy_jones_receipt",
    label: "Davy Jones locker — conserved 137 ETH",
    ethAmount: 137,
    verified: true,
    guardians: ["Blackbeard", "Anne Bonny", "Calico Jack", "Bartholomew", "Mary Read", "Henry Morgan", "Long John"],
    href: "/treasure/davy_jones_claim_receipt_1b27d2f7_9a45.json",
  },
  {
    id: "unity-manifest",
    kind: "unity_manifest",
    label: "Unity proof — J_forward = J_backward = 137 ETH",
    ethAmount: 137,
    verified: true,
    href: "/treasure/MANIFEST_f42c.json",
  },
  {
    id: "zkstarknet-mainnet",
    kind: "stark_bridge",
    label: "zkStarknet mainnet claim — 137.19 ETH",
    ethAmount: 137.190325,
    verified: true,
    href: "/treasure/zkstarknet-mainnet-claim.json",
  },
  {
    id: "stark-bridge-1814332222",
    kind: "stark_bridge",
    label: "Stark bridge claim — 137.19 ETH sound",
    ethAmount: 137.190325,
    verified: true,
    href: "/treasure/stark-bridge-claim-1814332222_88b0.json",
  },
  {
    id: "wormhole-vaa",
    kind: "wormhole_vaa",
    label: "Wormhole VAA — micro-plunder",
    ethAmount: 0.137190325,
    verified: true,
    href: "/treasure/wormhole_vaa_47fa.json",
  },
  {
    id: "layerzero-delivery",
    kind: "layerzero_delivery",
    label: "LayerZero delivery — DELIVERED",
    ethAmount: 0.137190325,
    verified: true,
    href: "/treasure/layerzero_delivery_079b.json",
  },
  {
    id: "claim-tx-ready",
    kind: "claim_tx",
    label: "SphinxWormholeBridge — SIGNED_READY_TO_BROADCAST",
    ethAmount: 0.13719,
    verified: true,
    href: "/treasure/claim_tx_eba9.json",
  },
  {
    id: "vaa-broadcast",
    kind: "vaa_broadcast",
    label: "VAA broadcast — guardian quorum met",
    ethAmount: 0.13719,
    verified: true,
    href: "/treasure/vaa_broadcast_record_89b9.json",
  },
  {
    id: "treasure-map-zkurru",
    kind: "treasure_map",
    label: "zkURRU treasure map — 9 module commitments",
    ethAmount: 0,
    verified: true,
    href: "/treasure/zkurru-treasure-map-proofs_5939.json",
  },
  {
    id: "spectral-epoch-52",
    kind: "spectral_proof",
    label: "Spectral proof epoch 52 · BTC blk 962218",
    ethAmount: 0,
    verified: true,
    href: "/treasure/spectral-proof-epoch-52-blk962218_b37c.json",
  },
  {
    id: "genesis-mainnet",
    kind: "genesis",
    label: "Genesis mainnet attestation — CREATE2 salt 0x7c2bac1d",
    ethAmount: 0,
    verified: true,
    href: "/treasure/genesis-mainnet_9334.json",
  },
];

export type RollupFundingLedger = {
  canonicalEthBooty: number;
  microBridgeEth: number;
  totalEthBooty: number;
  totalUsdBooty: number;
  solBudgetNeeded: number;
  solAffordable: number;
  fullyFunded: boolean;
  surplusSol: number;
  proofCount: number;
  verifiedCount: number;
  captainGreeting: string;
};

const MICRO_KINDS = new Set<TreasureProofKind>([
  "wormhole_vaa",
  "layerzero_delivery",
  "claim_tx",
  "vaa_broadcast",
]);

export function computeRollupFundingFromTreasure(
  proofs: TreasureProof[] = TREASURE_PROOFS,
  solBudget = ROLLUP_SOL_BUDGET,
): RollupFundingLedger {
  const verified = proofs.filter((p) => p.verified);

  const canonicalEthBooty = Math.max(
    ...verified
      .filter((p) => p.kind === "davy_jones_receipt" || p.kind === "unity_manifest" || p.kind === "stark_bridge")
      .map((p) => p.ethAmount),
    0,
  );

  const microBridgeEth = verified
    .filter((p) => MICRO_KINDS.has(p.kind))
    .reduce((sum, p) => sum + p.ethAmount, 0);

  const totalEthBooty = canonicalEthBooty + microBridgeEth;
  const totalUsdBooty = totalEthBooty * ETH_USD_ORACLE;
  const solAffordable = totalUsdBooty / SOL_USD_ORACLE;
  const fullyFunded = solAffordable >= solBudget;
  const surplusSol = Math.max(0, solAffordable - solBudget);

  return {
    canonicalEthBooty,
    microBridgeEth,
    totalEthBooty,
    totalUsdBooty,
    solBudgetNeeded: solBudget,
    solAffordable,
    fullyFunded,
    surplusSol,
    proofCount: proofs.length,
    verifiedCount: verified.length,
    captainGreeting: fullyFunded
      ? "Arrr, matey — the hold overflows! Rollup deploy be fully funded from Davy Jones booty."
      : "Avast — treasure proofs verified, but SOL conversion thin. Hoist localnet or hit the faucet.",
  };
}

export function targetSolFromTreasure(
  ledger?: RollupFundingLedger,
  cluster: "devnet" | "mainnet-beta" = "devnet",
): number {
  const l = ledger ?? computeRollupFundingFromTreasure();
  if (cluster === "mainnet-beta") {
    return l.fullyFunded ? solBudgetFromEthBooty(l.canonicalEthBooty) : MAINNET_MIN_PROGRAM_SOL;
  }
  if (!l.fullyFunded) return ROLLUP_SOL_BUDGET;
  return Math.min(l.solBudgetNeeded, Math.ceil(l.solAffordable));
}
