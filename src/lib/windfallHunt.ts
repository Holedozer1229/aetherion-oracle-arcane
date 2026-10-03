/**
 * Windfall Hunt — honest micro-recovery orchestrator + Caduceus fortune.
 *
 * Two tiers: MICRO_DUST (spendable micro today) vs PROOF_LEDGER_CLAIM (137 ETH nominal
 * via STARK / transmutation / bridge — included as top claim path, not fake L1 balance).
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { reflect } from "./quantumCaduceus";
import { hashStr } from "./aetherionV4";
import { MAJOR_CARDS } from "@/data/tarotCards";
import {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  TREASURE_VAULT,
} from "./pirateTreasureFunding";
import {
  ENGINE_GAS,
  FALLBACK_L1_WEI_PER_GAS,
  LAST_VACUUM_NET_WEI,
  parseWei,
  weiToEth,
} from "./engineSelfFund";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";
import { ATTESTATION_CREDIT_CAP_EXCAL } from "./genesisLoanMechanisms";
import { TETRA_POW_PATH, TETRA_REWARD, TETRA_TICK } from "./tetraPow";
import { GRANT_TARGETS, OUTREACH_SEQUENCE } from "./qai/fundingPlaybook";
import { CROSS_CHAIN_MINE_PATH } from "./crossChainCpuMine";
import {
  STARK_BRIDGE_CLAIM_PATH,
  ZKSTARKNET_CLAIM_PATH,
} from "./zkStarknetClaim";

export const SPENDABILITY_PLAYBOOK_PATH = "/treasure/spendability-playbook.json";
export const WINDFALL_HUNT_PATH = "/treasure/windfall-hunt.json";
export const WINDFALL_STATUS_PATH = "/treasure/windfall-status.json";
export const WINDFALL_PAGE_PATH = "/windfall";
export const TRANSMUTATION137_PATH = "/caduceus/speculative/transmutation";
export const MANUAL_CLAIM_EXPORT_PATH = "/treasure/manual-claim-export.json";

export const WINDFALL_HONESTY =
  "137 ETH is included as PROOF_LEDGER_CLAIM — nominal attestation via STARK/bridge, not spendable L1 without tx proof. MICRO_DUST paths (~0.007 ETH) recoverable with keys. No fake txs. Cross-chain CPU mine: mainnet BTC/ETH not CPU-winnable.";

export type WindfallTier = "MICRO_DUST" | "PROOF_LEDGER_CLAIM";

export type WindfallCategory =
  | "l1_eth"
  | "l2_eth"
  | "ledger_excal"
  | "grant_potential"
  | "attestation"
  | "proof_ledger_claim"
  | "evidence_only";

export type WindfallPathId =
  | "zksync-vault-withdraw"
  | "vacuum-one-shot"
  | "skynt-l1-consolidate"
  | "vault-l1-dust"
  | "tetra-excal-mine"
  | "genesis-excal-credit"
  | "grant-nsf-sbir"
  | "grant-doe-chips"
  | "aqai-outreach"
  | "solana-rent-close"
  | "compound-berth"
  | "proof-ledger-137";

export type WindfallPath = {
  rank: number;
  id: WindfallPathId;
  title: string;
  category: WindfallCategory;
  tier: WindfallTier;
  recoverableEth: number;
  recoverableUsd: number;
  netEth: number;
  netUsd: number;
  recoverableToday: boolean;
  requiresVaultKey: boolean;
  requiresOperatorGas: boolean;
  requiresExternalFunding: boolean;
  liveFlag?: string;
  artifact?: string;
  steps: string[];
  commands: string[];
  blockers: string[];
  honesty: {
    proofLedgerNotCollateral: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export type WindfallOracleReading = {
  seed: string;
  card: string;
  caduceus: { state: string; hexagram: string; harmony: number };
  tetraTipHash: string | null;
  fortune: string;
  seal: string;
};

export type WindfallPlaybook = {
  personalizedFor: string;
  founderEmail: string;
  pitchDeck: string;
  grantHooks: { id: string; name: string; band: string; action: string }[];
  outreachSteps: string[];
  nextHumanActions: string[];
};

export type WindfallHunt = {
  kind: "windfall-hunt";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: "MICRO_DUST_WINDFALL" | "PROOF_LEDGER_CLAIM" | "EVIDENCE_ONLY" | "FAIL_CLOSED";
  honestSummary: string;
  totals: {
    grossRecoverableEth: number;
    grossRecoverableUsd: number;
    netRecoverableEth: number;
    netRecoverableUsd: number;
    recoverableTodayEth: number;
    recoverableTodayUsd: number;
    proofLedgerClaimEth: number;
    proofLedgerClaimUsd: number;
    grantPotentialUsd: number;
    excalLedgerUnits: number;
    /** @deprecated use proofLedgerClaimEth — kept for artifact compat */
    proofLedgerExcludedEth: number;
  };
  oracle: WindfallOracleReading;
  paths: WindfallPath[];
  playbook: WindfallPlaybook;
  orchestrator: {
    dryRunCommand: string;
    liveCommand: string;
    chainOrder: string[];
    artifact: typeof WINDFALL_HUNT_PATH;
  };
  crossRefs: {
    spendability: typeof SPENDABILITY_PLAYBOOK_PATH;
    dustVacuum: "/treasure/dust-vacuum-status.json";
    tetraPow: typeof TETRA_POW_PATH;
    crossChainMine: typeof CROSS_CHAIN_MINE_PATH;
    aqaiFunding: "/treasure/aqai-funding-outreach.json";
    founderBootstrap: "/founder-bootstrap";
    chronoloanBtc500: "/caduceus/speculative/chronoloan-btc500";
    transmutation137: typeof TRANSMUTATION137_PATH;
    zkStarknetClaim: typeof ZKSTARKNET_CLAIM_PATH;
    starkBridgeClaim: typeof STARK_BRIDGE_CLAIM_PATH;
    manualClaimExport: typeof MANUAL_CLAIM_EXPORT_PATH;
  };
  honesty: {
    failClosed: true;
    doesNotMint137Eth: true;
    notSpendableL1Eth: true;
    note: typeof WINDFALL_HONESTY;
  };
};

export type WindfallStatus = {
  kind: "windfall-status";
  version: "1.0.0";
  updatedAt: string;
  verdict: WindfallHunt["verdict"];
  honestSummary: string;
  netRecoverableEth: number;
  netRecoverableUsd: number;
  recoverableTodayEth: number;
  recoverableTodayUsd: number;
  grantPotentialUsd: number;
  topPath: { id: WindfallPathId; title: string; netEth: number; recoverableToday: boolean } | null;
  proofLedgerClaimEth: number;
  proofLedgerClaimUsd: number;
  /** @deprecated use proofLedgerClaimEth */
  proofLedgerExcludedEth: number;
  huntArtifact: typeof WINDFALL_HUNT_PATH;
  refreshCount?: number;
};

export type WindfallProbe = {
  vaultL1Wei: bigint;
  vaultZkWei: bigint;
  operatorL1Wei: bigint;
  skyntPortfolioL1Wei: bigint;
  vacuumStockWei?: bigint;
  vacuumNetWei?: bigint;
  vacuumCostWei?: bigint;
  solanaLamports?: bigint;
  tetraSupply?: number;
  tetraTipHash?: string | null;
  operatorAddress?: string;
  signerPresent?: boolean;
  signerIsVault?: boolean;
  spendabilityVerdict?: string | null;
  ethUsd?: number;
  l1WeiPerGas?: bigint;
  live?: boolean;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function roundUsd(n: number): number {
  return Math.round(n * 100) / 100;
}

function ethToUsd(eth: number, rate: number): number {
  return roundUsd(eth * rate);
}

function minDeployGasEth(l1WeiPerGas?: bigint): number {
  const gas = l1WeiPerGas ?? FALLBACK_L1_WEI_PER_GAS;
  return weiToEth(gas * ENGINE_GAS.l1Deploy);
}

export function buildWindfallOracle(seed = "windfall"): WindfallOracleReading {
  const reading = reflect("fortune");
  const card = MAJOR_CARDS[hashStr(seed) % MAJOR_CARDS.length]!;
  const knot = ["windfall-oracle", seed, TETRA_REWARD, CANONICAL_BOOTY_ETH, TREASURE_VAULT].join("|");
  const fortunes = [
    "The caduceus points to micro-dust, not the ghost galleon. Withdraw zkSync first — then vacuum the well once.",
    "Tetra-PoW pays 50 EXCAL per block — ledger only until CREATE2 lives. Mine for attestation, not L1 ETH.",
    "Grants are the honest windfall: NSF SBIR Phase I waits at the portal. The oracle does not mint collateral.",
    "137 ETH echoes in proof artifacts. Keys unlock pennies on L1 — clarity is the surprise.",
  ];
  return {
    seed,
    card: card.name,
    caduceus: {
      state: reading.higher.aetherion.state,
      hexagram: reading.higher.aetherion.hexagram.name,
      harmony: Number(reading.combinedHarmony.toFixed(4)),
    },
    tetraTipHash: null,
    fortune: fortunes[hashStr(seed + "fortune") % fortunes.length]!,
    seal: toHex(sha256(new TextEncoder().encode(knot))),
  };
}

/** Daily oracle — deterministic tarot + micro-path from date + Tetra tip hash. */
export function buildDailyWindfallOracle(
  dateKey: string,
  tetraTipHash: string | null,
  paths: WindfallPath[],
): WindfallOracleReading & { recommendedPathId: WindfallPathId; recommendedTitle: string } {
  const seed = ["daily-windfall", dateKey, tetraTipHash ?? "no-tip"].join("|");
  const oracle = buildWindfallOracle(seed);
  oracle.tetraTipHash = tetraTipHash;
  const eligible = paths;
  const idx = hashStr(seed + "path") % eligible.length;
  const pick = eligible[idx]!;
  return {
    ...oracle,
    recommendedPathId: pick.id,
    recommendedTitle: pick.title,
    fortune: `Today's caduceus whispers: ${pick.title}. ${oracle.fortune}`,
  };
}

function zkWithdrawNetEth(vaultZkEth: number, l1WeiPerGas?: bigint): number {
  const gas = l1WeiPerGas ?? FALLBACK_L1_WEI_PER_GAS;
  const feeEth = weiToEth(gas * (ENGINE_GAS.zkWithdraw + ENGINE_GAS.zkWithdrawL1Finalize));
  return Math.max(0, vaultZkEth - feeEth);
}

function vacuumNetEth(stockWei: bigint, netWei?: bigint): number {
  if (netWei != null && netWei > 0n) return weiToEth(netWei);
  return weiToEth(stockWei);
}

export function buildWindfallPaths(input: WindfallProbe): WindfallPath[] {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const vaultL1Eth = weiToEth(input.vaultL1Wei);
  const vaultZkEth = weiToEth(input.vaultZkWei);
  const skyntL1Eth = weiToEth(input.skyntPortfolioL1Wei);
  const stockWei = input.vacuumStockWei ?? parseWei(LAST_VACUUM_NET_WEI);
  const vacuumGrossEth = weiToEth(stockWei);
  const vacuumNet = vacuumNetEth(stockWei, input.vacuumNetWei);
  const zkNet = zkWithdrawNetEth(vaultZkEth, input.l1WeiPerGas);
  const minGas = minDeployGasEth(input.l1WeiPerGas);
  const operatorEth = weiToEth(input.operatorL1Wei);
  const operatorFunded = operatorEth >= minGas;
  const signerIsVault = input.signerIsVault ?? false;
  const signerPresent = input.signerPresent ?? false;
  const tetraSupply = input.tetraSupply ?? 0;

  const paths: Omit<WindfallPath, "rank" | "tier">[] = [
    {
      id: "zksync-vault-withdraw",
      title: "zkSync vault dust → L1 finalize",
      category: "l2_eth",
      recoverableEth: vaultZkEth,
      recoverableUsd: ethToUsd(vaultZkEth, ethUsd),
      netEth: zkNet,
      netUsd: ethToUsd(zkNet, ethUsd),
      recoverableToday: signerIsVault && (operatorFunded || zkNet > minGas),
      requiresVaultKey: true,
      requiresOperatorGas: !operatorFunded,
      requiresExternalFunding: false,
      liveFlag: "CLAIM_WITHDRAWAL_LIVE=1",
      artifact: "/treasure/claim-withdrawal-status.json",
      steps: [
        "Confirm vault EOA holds zkSync balance (live RPC).",
        "Set TREASURE_BRIDGE_PRIVATE_KEY to vault private key.",
        "Initiate withdraw on zkSync Era; wait challenge period.",
        "Finalize on L1 with operator or vault key.",
      ],
      commands: ["npm run claim:withdrawal", "CLAIM_WITHDRAWAL_LIVE=1 node scripts/claim-withdrawal-l1.mjs"],
      blockers: signerPresent && !signerIsVault ? ["Signer is not vault — need vault key"] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: `Recovers ~${vaultZkEth.toFixed(6)} ETH documented dust — not 137 ETH proof ledger.`,
      },
    },
    {
      id: "vacuum-one-shot",
      title: "Vacuum leftover stock (one-shot)",
      category: "l1_eth",
      recoverableEth: vacuumGrossEth,
      recoverableUsd: ethToUsd(vacuumGrossEth, ethUsd),
      netEth: vacuumNet,
      netUsd: ethToUsd(vacuumNet, ethUsd),
      recoverableToday: vacuumNet > 0 && (signerPresent || operatorFunded),
      requiresVaultKey: false,
      requiresOperatorGas: !operatorFunded,
      requiresExternalFunding: false,
      liveFlag: "VACUUM_LIVE=1",
      artifact: "/treasure/dust-vacuum-status.json",
      steps: [
        "Run dust vacuum dry-run to inventory profitable lots.",
        "Fund operator with min L1 gas if signer lacks balance.",
        "Execute one-shot sweep — well empties after real broadcast.",
      ],
      commands: ["npm run vacuum:dust:once", "VACUUM_LIVE=1 npm run vacuum:dust:once"],
      blockers: ["After one real sweep the well is empty — not recurring income."],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "LAST_VACUUM_NET_WEI is a one-shot stock. Separate from 137 ETH proof-ledger claim tier.",
      },
    },
    {
      id: "skynt-l1-consolidate",
      title: "SKYNT portfolio L1 micro-consolidate",
      category: "l1_eth",
      recoverableEth: skyntL1Eth,
      recoverableUsd: ethToUsd(skyntL1Eth, ethUsd),
      netEth: Math.max(0, skyntL1Eth - minGas * 0.1),
      netUsd: ethToUsd(Math.max(0, skyntL1Eth - minGas * 0.1), ethUsd),
      recoverableToday: skyntL1Eth > minGas && signerPresent,
      requiresVaultKey: false,
      requiresOperatorGas: true,
      requiresExternalFunding: !operatorFunded,
      liveFlag: "VACUUM_LIVE=1",
      artifact: "/treasure/dust-vacuum-status.json",
      steps: [
        "Inventory SKYNT portfolio sender balance on L1.",
        "Consolidate profitable wei to vault with documented signer.",
      ],
      commands: ["npm run vacuum:dust:once"],
      blockers: skyntL1Eth <= minGas ? ["Balance below gas floor"] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Portfolio contract balance — keys required. Not proof-ledger collateral.",
      },
    },
    {
      id: "vault-l1-dust",
      title: "Vault L1 micro-dust",
      category: "l1_eth",
      recoverableEth: vaultL1Eth,
      recoverableUsd: ethToUsd(vaultL1Eth, ethUsd),
      netEth: Math.max(0, vaultL1Eth - minGas * 0.05),
      netUsd: ethToUsd(Math.max(0, vaultL1Eth - minGas * 0.05), ethUsd),
      recoverableToday: vaultL1Eth > 0 && signerIsVault,
      requiresVaultKey: true,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      steps: ["Vault already holds L1 dust — consolidate or spend with vault key."],
      commands: ["npm run ledger:live"],
      blockers: vaultL1Eth < minGas * 0.01 ? ["Below meaningful sweep threshold"] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Micro-dust on vault EOA — attestation anchor, not 137 ETH title.",
      },
    },
    {
      id: "tetra-excal-mine",
      title: "Tetra-PoW EXCAL mine (ledger)",
      category: "ledger_excal",
      recoverableEth: 0,
      recoverableUsd: 0,
      netEth: 0,
      netUsd: 0,
      recoverableToday: true,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      artifact: TETRA_POW_PATH,
      steps: [
        "CPU-mine Tetra-PoW blocks — 50 EXCAL reward per block.",
        "Ledger EXCAL is not L1 ERC-20 until CREATE2 deploy.",
        `Predicted L1 berth: ${EXCAL_CREATE2_PREDICTED}`,
      ],
      commands: ["npm run tetra:mine", "npm run mine:crosschain", "npm run mine:mainnet"],
      blockers: ["EXCAL supply is attestation ledger — not spendable L1 ETH today."],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: `Current supply ~${tetraSupply} ${TETRA_TICK}. Echo of 50 BTC genesis — not a peg.`,
      },
    },
    {
      id: "genesis-excal-credit",
      title: "Genesis attestation EXCAL credit",
      category: "attestation",
      recoverableEth: 0,
      recoverableUsd: 0,
      netEth: 0,
      netUsd: 0,
      recoverableToday: false,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      artifact: "/treasure/genesis-loan-status.json",
      steps: [
        `BIP-322 sealed bundle → up to ${ATTESTATION_CREDIT_CAP_EXCAL} ${TETRA_TICK} ledger credit.`,
        "Vacuum gas facility against leftover stock — not 137 ETH.",
        "Never sweep Bitcoin genesis UTXO.",
      ],
      commands: ["npm run self-fund:genesis-loan"],
      blockers: ["EXCAL is not 1:1 BTC. Not Aave collateral."],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Attestation credit only — ledger units, not L1 ETH windfall.",
      },
    },
    {
      id: "grant-nsf-sbir",
      title: "NSF SBIR Phase I (grant portal)",
      category: "grant_potential",
      recoverableEth: 0,
      recoverableUsd: 290_000,
      netEth: 0,
      netUsd: 290_000,
      recoverableToday: false,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      artifact: "/treasure/aqai-funding-outreach.json",
      steps: [
        "Draft Project Pitch from hardware/aetherion-qai/funding/GRANTS.md",
        "Register SAM.gov entity",
        "Submit via NSF SBIR portal — human required",
      ],
      commands: ["npm run funding:outreach", "Print /chipset/pitch-deck.html → PDF"],
      blockers: ["Portal submission — not auto-claimed", "Competitive — not guaranteed"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Grant band $275–305k illustrative. Real funding requires approved application.",
      },
    },
    {
      id: "grant-doe-chips",
      title: "DOE / CHIPS / state semi grants",
      category: "grant_potential",
      recoverableEth: 0,
      recoverableUsd: 500_000,
      netEth: 0,
      netUsd: 500_000,
      recoverableToday: false,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      artifact: "/treasure/aqai-funding-outreach.json",
      steps: GRANT_TARGETS.filter((g) => g.id !== "G-NSF-SBIR").map((g) => `${g.name}: ${g.action}`),
      commands: ["npm run funding:outreach"],
      blockers: ["FOA calendar dependent", "Counsel on eligibility"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Potential non-dilutive capital — not recoverable on-chain today.",
      },
    },
    {
      id: "aqai-outreach",
      title: "AQAI angel / pre-seed outreach",
      category: "grant_potential",
      recoverableEth: 0,
      recoverableUsd: 1_500_000,
      netEth: 0,
      netUsd: 1_500_000,
      recoverableToday: false,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      artifact: "/treasure/aqai-funding-outreach.json",
      steps: [...OUTREACH_SEQUENCE],
      commands: ["npm run funding:outreach", "AQAI_OUTREACH_LIVE=1 npm run funding:outreach"],
      blockers: ["Replace Example CRM rows", "Human warm intros"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "$1.5M SAFE ask illustrative — requires real investor closes.",
      },
    },
    {
      id: "solana-rent-close",
      title: "Solana deploy wallet rent reclaim",
      category: "l1_eth",
      recoverableEth: 0,
      recoverableUsd: 0,
      netEth: 0,
      netUsd: 0,
      recoverableToday: (input.solanaLamports ?? 0n) > 0n,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      artifact: "/treasure/dust-vacuum-status.json",
      steps: ["Scan Solana token accounts for closeable rent.", "Close empty ATAs with deploy key."],
      commands: ["npm run vacuum:dust:once"],
      blockers: ["Mainnet rent is SOL — convert separately if needed"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Solana lamports — not L1 ETH unless swapped.",
      },
    },
    {
      id: "compound-berth",
      title: "Self-compound CREATE2 berth",
      category: "l1_eth",
      recoverableEth: vacuumNet,
      recoverableUsd: ethToUsd(vacuumNet, ethUsd),
      netEth: Math.max(0, vacuumNet - minGas),
      netUsd: ethToUsd(Math.max(0, vacuumNet - minGas), ethUsd),
      recoverableToday: operatorFunded && vacuumNet > minGas,
      requiresVaultKey: false,
      requiresOperatorGas: true,
      requiresExternalFunding: !operatorFunded,
      liveFlag: "COMPOUND_LIVE=1",
      artifact: "/treasure/compound-status.json",
      steps: [
        "Compound documented leftover into predetermined CREATE2 berth.",
        "Micro-dust only — 137 ETH uses separate PROOF_LEDGER_CLAIM pipeline.",
      ],
      commands: ["npm run compound:live"],
      blockers: !operatorFunded ? [`Operator needs ~${minGas.toFixed(6)} ETH for deploy`] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Compounds own dust only — never proof-ledger title.",
      },
    },
    {
      id: "proof-ledger-137",
      title: "137 ETH proof-ledger claim (STARK / bridge)",
      category: "proof_ledger_claim",
      recoverableEth: CANONICAL_BOOTY_ETH,
      recoverableUsd: ethToUsd(CANONICAL_BOOTY_ETH, ethUsd),
      netEth: 0,
      netUsd: ethToUsd(CANONICAL_BOOTY_ETH, ethUsd),
      recoverableToday: false,
      requiresVaultKey: true,
      requiresOperatorGas: true,
      requiresExternalFunding: false,
      artifact: ZKSTARKNET_CLAIM_PATH,
      steps: [
        "Review SKYNT / stark-bridge proof artifacts (137.190325 ETH nominal).",
        "Deploy SphinxBootyBridge or use existing vault proxy on zkSync Era.",
        "Run claim pipeline: STARK proof → claimStarkProof (value 0) — tx proof required.",
        "Cross-ref transmutation137 + ChronoLoan for full claim theory.",
        "Export manual claim bundle for human broadcast.",
      ],
      commands: [
        "npm run claim:zkstarknet",
        "npm run claim:export",
        "npm run spendability:audit",
        "npm run mine:crosschain",
      ],
      blockers: [
        "NOT spendable L1 ETH without successful claimStarkProof tx",
        "No fake balance — bridge must hold real ETH for release",
        input.spendabilityVerdict ? `Spendability verdict: ${input.spendabilityVerdict}` : "Run spendability audit",
        "Vault key + operator gas required for live claim",
      ],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: `PROOF_LEDGER_CLAIM tier: ${CANONICAL_BOOTY_ETH} ETH nominal in artifacts. Included as top-ranked claim path — netEth=0 until tx proof. Does not fake L1 balance.`,
      },
    },
  ];

  return paths
    .map((p) => ({
      ...p,
      tier: (p.id === "proof-ledger-137" ? "PROOF_LEDGER_CLAIM" : "MICRO_DUST") as WindfallTier,
    }))
    .sort((a, b) => {
      const score = (p: Omit<WindfallPath, "rank">) => {
        if (p.id === "proof-ledger-137") return 100_000 + p.recoverableUsd;
        if (p.recoverableToday && (p.category === "l1_eth" || p.category === "l2_eth")) {
          return 10_000 + p.netUsd;
        }
        if (p.category === "l1_eth" || p.category === "l2_eth") return 1_000 + p.netUsd;
        if (p.category === "ledger_excal" || p.category === "attestation") return 100 + p.netUsd;
        if (p.category === "grant_potential") return 10 + p.netUsd * 0.0001;
        return p.netUsd;
      };
      return score(b) - score(a);
    })
    .map((p, i) => ({ ...p, rank: i + 1 }));
}

export function buildWindfallPlaybook(): WindfallPlaybook {
  return {
    personalizedFor: "Travis D Jones · AETHERION QAI founder",
    founderEmail: "sphinxqasi@gmail.com",
    pitchDeck: "/chipset/pitch-deck.html",
    grantHooks: GRANT_TARGETS.map((g) => ({
      id: g.id,
      name: g.name,
      band: g.band,
      action: g.action,
    })),
    outreachSteps: [...OUTREACH_SEQUENCE],
    nextHumanActions: [
      "Run npm run windfall:hunt — refresh honest recovery map",
      "Review 137 ETH PROOF_LEDGER_CLAIM — npm run claim:export + claim:zkstarknet",
      "Run npm run mine:crosschain — parallel CPU hunts across networks",
      "Set TREASURE_BRIDGE_PRIVATE_KEY if vault key available",
      "Fund operator ~0.00013 ETH OR withdraw zkSync dust first",
      "Submit NSF SBIR Project Pitch (portal — human)",
    ],
  };
}

export function buildWindfallStatus(hunt: WindfallHunt, refreshCount = 0): WindfallStatus {
  const proof137 = hunt.paths.find((p) => p.id === "proof-ledger-137");
  const topMicro = hunt.paths.find((p) => p.tier === "MICRO_DUST" && p.netEth > 0) ?? hunt.paths[1] ?? null;
  const top = proof137 ?? topMicro;
  return {
    kind: "windfall-status",
    version: "1.0.0",
    updatedAt: hunt.updatedAt,
    verdict: hunt.verdict,
    honestSummary: hunt.honestSummary,
    netRecoverableEth: hunt.totals.netRecoverableEth,
    netRecoverableUsd: hunt.totals.netRecoverableUsd,
    recoverableTodayEth: hunt.totals.recoverableTodayEth,
    recoverableTodayUsd: hunt.totals.recoverableTodayUsd,
    grantPotentialUsd: hunt.totals.grantPotentialUsd,
    topPath: top
      ? { id: top.id, title: top.title, netEth: top.netEth, recoverableToday: top.recoverableToday }
      : null,
    proofLedgerClaimEth: hunt.totals.proofLedgerClaimEth,
    proofLedgerClaimUsd: hunt.totals.proofLedgerClaimUsd,
    proofLedgerExcludedEth: hunt.totals.proofLedgerClaimEth,
    huntArtifact: WINDFALL_HUNT_PATH,
    refreshCount,
  };
}

export function buildWindfallHunt(input: WindfallProbe): WindfallHunt {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const paths = buildWindfallPaths(input);
  const oracle = buildWindfallOracle("windfall");
  oracle.tetraTipHash = input.tetraTipHash ?? null;

  const l1Paths = paths.filter((p) => p.category === "l1_eth" || p.category === "l2_eth");
  const grossEth = l1Paths.reduce((s, p) => s + p.recoverableEth, 0);
  const netEth = l1Paths.reduce((s, p) => s + p.netEth, 0);
  const todayEth = paths.filter((p) => p.recoverableToday).reduce((s, p) => s + p.netEth, 0);
  const grantUsd = paths
    .filter((p) => p.category === "grant_potential")
    .reduce((s, p) => s + p.recoverableUsd, 0);
  const excalUnits = (input.tetraSupply ?? 0) + ATTESTATION_CREDIT_CAP_EXCAL;

  const verdict: WindfallHunt["verdict"] =
    todayEth > 0
      ? "MICRO_DUST_WINDFALL"
      : netEth > 0
        ? "MICRO_DUST_WINDFALL"
        : "PROOF_LEDGER_CLAIM";

  const proofUsd = ethToUsd(CANONICAL_BOOTY_ETH, ethUsd);
  const honestSummary =
    todayEth > 0
      ? `Two-tier windfall: PROOF_LEDGER_CLAIM ${CANONICAL_BOOTY_ETH} ETH (~$${proofUsd.toLocaleString()} nominal) via STARK/bridge + MICRO_DUST ~${todayEth.toFixed(6)} ETH (~$${ethToUsd(todayEth, ethUsd)}) recoverable today with keys. Grants ($${grantUsd.toLocaleString()} potential) require human submission.`
      : `PROOF_LEDGER_CLAIM: ${CANONICAL_BOOTY_ETH} ETH (~$${proofUsd.toLocaleString()}) nominal in artifacts — tx proof required, not spendable L1 today. Micro-dust ~${netEth.toFixed(6)} ETH (~$${ethToUsd(netEth, ethUsd)}) with keys+gas.`;

  return {
    kind: "windfall-hunt",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: input.live ? "live" : "dry-run",
    verdict,
    honestSummary,
    totals: {
      grossRecoverableEth: roundUsd(grossEth * 1e6) / 1e6,
      grossRecoverableUsd: ethToUsd(grossEth, ethUsd),
      netRecoverableEth: roundUsd(netEth * 1e6) / 1e6,
      netRecoverableUsd: ethToUsd(netEth, ethUsd),
      recoverableTodayEth: roundUsd(todayEth * 1e6) / 1e6,
      recoverableTodayUsd: ethToUsd(todayEth, ethUsd),
      proofLedgerClaimEth: CANONICAL_BOOTY_ETH,
      proofLedgerClaimUsd: proofUsd,
      grantPotentialUsd: grantUsd,
      excalLedgerUnits: excalUnits,
      proofLedgerExcludedEth: CANONICAL_BOOTY_ETH,
    },
    oracle,
    paths,
    playbook: buildWindfallPlaybook(),
    orchestrator: {
      dryRunCommand: "npm run windfall:hunt",
      liveCommand: "WINDFALL_LIVE=1 npm run windfall:hunt",
      chainOrder: [
        "137 ETH proof-ledger claim rank",
        "live RPC balances",
        "cross-chain CPU mine",
        "spendability cross-ref",
        "dust vacuum inventory",
        "zkSync withdraw math",
        "tetra supply",
        "grant hooks",
        "oracle seal",
      ],
      artifact: WINDFALL_HUNT_PATH,
    },
    crossRefs: {
      spendability: SPENDABILITY_PLAYBOOK_PATH,
      dustVacuum: "/treasure/dust-vacuum-status.json",
      tetraPow: TETRA_POW_PATH,
      crossChainMine: CROSS_CHAIN_MINE_PATH,
      aqaiFunding: "/treasure/aqai-funding-outreach.json",
      founderBootstrap: "/founder-bootstrap",
      chronoloanBtc500: "/caduceus/speculative/chronoloan-btc500",
      transmutation137: TRANSMUTATION137_PATH,
      zkStarknetClaim: ZKSTARKNET_CLAIM_PATH,
      starkBridgeClaim: STARK_BRIDGE_CLAIM_PATH,
      manualClaimExport: MANUAL_CLAIM_EXPORT_PATH,
    },
    honesty: {
      failClosed: true,
      doesNotMint137Eth: true,
      notSpendableL1Eth: true,
      note: WINDFALL_HONESTY,
    },
  };
}

export function windfallTraceLines(hunt: WindfallHunt): string[] {
  return [
    "╔══════════════════════════════════════════════════════════════╗",
    "║  WINDFALL HUNT — honest micro-recovery + Caduceus oracle       ║",
    "╚══════════════════════════════════════════════════════════════╝",
    `Verdict: ${hunt.verdict}`,
    hunt.honestSummary,
    "",
    `Oracle · ${hunt.oracle.card} · ${hunt.oracle.caduceus.hexagram} (${hunt.oracle.caduceus.state})`,
    `Fortune · ${hunt.oracle.fortune}`,
    `Seal · ${hunt.oracle.seal}`,
    "",
    `Net L1/L2 recoverable: ${hunt.totals.netRecoverableEth} ETH ($${hunt.totals.netRecoverableUsd})`,
    `Recoverable TODAY (MICRO_DUST): ${hunt.totals.recoverableTodayEth} ETH ($${hunt.totals.recoverableTodayUsd})`,
    `PROOF_LEDGER_CLAIM: ${hunt.totals.proofLedgerClaimEth} ETH ($${hunt.totals.proofLedgerClaimUsd.toLocaleString()} nominal — tx proof required)`,
    `Grant potential: $${hunt.totals.grantPotentialUsd.toLocaleString()} (not on-chain)`,
    "",
    "Top paths:",
    ...hunt.paths.slice(0, 6).map((p) => `  [${p.rank}] ${p.title} · $${p.netUsd} net · today=${p.recoverableToday}`),
    "",
    `Dry-run: ${hunt.orchestrator.dryRunCommand}`,
    `Live:    ${hunt.orchestrator.liveCommand}`,
    "",
    hunt.honesty.note,
  ];
}
