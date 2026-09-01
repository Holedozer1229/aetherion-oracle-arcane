/**
 * Windfall Hunt — honest micro-recovery orchestrator + Caduceus fortune.
 *
 * 137.190325 ETH is proof-ledger only. This module ranks every REAL path
 * recoverable today (micro-dust, grants, ledger EXCAL) without fake txs.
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
import { SOLANA_DERIVED_EVM } from "./liveMainnetLedger";
import { EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";
import { ATTESTATION_CREDIT_CAP_EXCAL } from "./genesisLoanMechanisms";
import { TETRA_POW_PATH, TETRA_REWARD, TETRA_TICK } from "./tetraPow";
import { GRANT_TARGETS, OUTREACH_SEQUENCE } from "./qai/fundingPlaybook";
import {
  buildLogScaleSection,
  logExpectedValueScore,
  type LogScaleSection,
} from "./logDustScale";

export const SPENDABILITY_PLAYBOOK_PATH = "/treasure/spendability-playbook.json";

export const WINDFALL_HUNT_PATH = "/treasure/windfall-hunt.json";
export const WINDFALL_PAGE_PATH = "/windfall";

export const WINDFALL_HONESTY =
  "137 ETH is proof-ledger only — not spendable without real bridge balance. No fake txs, no simulated profits. Micro-dust paths need vault/operator keys. Grants need human portal submission.";

export type WindfallCategory =
  | "l1_eth"
  | "l2_eth"
  | "ledger_excal"
  | "grant_potential"
  | "attestation"
  | "evidence_only";

export type WindfallPathId =
  | "zksync-vault-withdraw"
  | "vacuum-one-shot"
  | "skynt-l1-consolidate"
  | "skynt-base-consolidate"
  | "legacy-vault-base-dust"
  | "legacy-vault-l1-micro"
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
  /** Gross recoverable before fees — honest on-chain or ledger amount. */
  recoverableEth: number;
  recoverableUsd: number;
  netEth: number;
  netUsd: number;
  /** True only when value can move TODAY with documented prerequisites met. */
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
  verdict: "MICRO_DUST_WINDFALL" | "EVIDENCE_ONLY" | "FAIL_CLOSED";
  honestSummary: string;
  totals: {
    grossRecoverableEth: number;
    grossRecoverableUsd: number;
    netRecoverableEth: number;
    netRecoverableUsd: number;
    recoverableTodayEth: number;
    recoverableTodayUsd: number;
    grantPotentialUsd: number;
    excalLedgerUnits: number;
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
    aqaiFunding: "/treasure/aqai-funding-outreach.json";
  };
  logScale: LogScaleSection;
  honesty: {
    failClosed: true;
    doesNotMint137Eth: true;
    notSpendableL1Eth: true;
    note: typeof WINDFALL_HONESTY;
  };
};

export type WindfallProbe = {
  vaultL1Wei: bigint;
  vaultZkWei: bigint;
  operatorL1Wei: bigint;
  skyntPortfolioL1Wei: bigint;
  /** SKYNT portfolio dust on Base L2 (discovered via RPC scan). */
  skyntBaseWei?: bigint;
  /** Legacy vault micro-dust on Base L2. */
  legacyVaultBaseWei?: bigint;
  /** Legacy vault L1 micro-dust (separate from active vault L1). */
  legacyVaultL1Wei?: bigint;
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
  const skyntBaseEth = weiToEth(input.skyntBaseWei ?? 0n);
  const legacyBaseEth = weiToEth(input.legacyVaultBaseWei ?? 0n);
  const legacyL1Eth = weiToEth(input.legacyVaultL1Wei ?? 0n);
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

  const paths: Omit<WindfallPath, "rank">[] = [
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
        note: "LAST_VACUUM_NET_WEI is a one-shot stock. Ghost galleon 137 ETH excluded.",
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
      id: "skynt-base-consolidate",
      title: "SKYNT portfolio Base L2 micro-dust",
      category: "l2_eth",
      recoverableEth: skyntBaseEth,
      recoverableUsd: ethToUsd(skyntBaseEth, ethUsd),
      netEth: Math.max(0, skyntBaseEth - minGas * 0.05),
      netUsd: ethToUsd(Math.max(0, skyntBaseEth - minGas * 0.05), ethUsd),
      recoverableToday: skyntBaseEth > minGas * 0.01 && signerPresent,
      requiresVaultKey: false,
      requiresOperatorGas: true,
      requiresExternalFunding: !operatorFunded,
      liveFlag: "VACUUM_LIVE=1",
      artifact: "/treasure/dust-vacuum-status.json",
      steps: [
        "Probe SKYNT portfolio on Base via MAX_L2_NETWORKS scan.",
        "Bridge or consolidate to active vault when value > sweep fee.",
      ],
      commands: ["VACUUM_LIVE=1 npm run vacuum:dust:once", "npm run dust:collect:live"],
      blockers: skyntBaseEth <= 0 ? ["No Base balance detected"] : skyntBaseEth < minGas * 0.01 ? ["Below gas floor"] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Base L2 SKYNT dust — discovered via RPC scan, not proof-ledger.",
      },
    },
    {
      id: "legacy-vault-base-dust",
      title: "Legacy vault Base L2 micro-dust",
      category: "l2_eth",
      recoverableEth: legacyBaseEth,
      recoverableUsd: ethToUsd(legacyBaseEth, ethUsd),
      netEth: Math.max(0, legacyBaseEth - minGas * 0.05),
      netUsd: ethToUsd(Math.max(0, legacyBaseEth - minGas * 0.05), ethUsd),
      recoverableToday: legacyBaseEth > minGas * 0.01 && signerIsVault,
      requiresVaultKey: true,
      requiresOperatorGas: true,
      requiresExternalFunding: false,
      liveFlag: "VACUUM_LIVE=1",
      artifact: "/treasure/dust-vacuum-status.json",
      steps: [
        "Legacy vault holds micro-dust on Base — requires original vault key.",
        "Consolidate to L1 when bridge fee < balance.",
      ],
      commands: ["VACUUM_LIVE=1 npm run vacuum:dust:once"],
      blockers: !signerIsVault ? ["Signer is not legacy vault — key absent"] : legacyBaseEth <= 0 ? ["No Base balance"] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Legacy vault Base dust — unreachable without original TREASURE_BRIDGE_PRIVATE_KEY.",
      },
    },
    {
      id: "legacy-vault-l1-micro",
      title: "Legacy vault L1 micro-dust",
      category: "l1_eth",
      recoverableEth: legacyL1Eth,
      recoverableUsd: ethToUsd(legacyL1Eth, ethUsd),
      netEth: Math.max(0, legacyL1Eth - minGas * 0.05),
      netUsd: ethToUsd(Math.max(0, legacyL1Eth - minGas * 0.05), ethUsd),
      recoverableToday: legacyL1Eth > minGas * 0.01 && signerIsVault,
      requiresVaultKey: true,
      requiresOperatorGas: false,
      requiresExternalFunding: false,
      steps: ["Legacy vault L1 wei — consolidate with original vault key."],
      commands: ["npm run ledger:live", "VACUUM_LIVE=1 npm run vacuum:dust:once"],
      blockers: !signerIsVault ? ["Original vault key required"] : legacyL1Eth <= 0 ? ["No L1 balance"] : [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Micro-dust on legacy vault EOA — not 137 ETH title.",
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
      commands: ["npm run tetra:mine", "npm run mine:mainnet"],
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
        "137 ETH explicitly excluded from compound loop.",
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
      title: "137 ETH proof-ledger (EXCLUDED)",
      category: "evidence_only",
      recoverableEth: CANONICAL_BOOTY_ETH,
      recoverableUsd: ethToUsd(CANONICAL_BOOTY_ETH, ethUsd),
      netEth: 0,
      netUsd: 0,
      recoverableToday: false,
      requiresVaultKey: false,
      requiresOperatorGas: false,
      requiresExternalFunding: true,
      artifact: SPENDABILITY_PLAYBOOK_PATH,
      steps: [
        "Documented in SKYNT / stark-bridge artifacts.",
        "No on-chain L1 balance — proof only.",
        "Spendability audit: NOT_SPENDABLE.",
      ],
      commands: ["npm run spendability:audit"],
      blockers: [
        "NOT_SPENDABLE — no bridge contract holding 137 ETH",
        "Vault is EOA — no claimStarkProof release path",
        input.spendabilityVerdict ? `Spendability verdict: ${input.spendabilityVerdict}` : "Run spendability audit if available",
      ],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "137 ETH remains proof-ledger only. This path is ranked last intentionally.",
      },
    },
  ];

  return paths
    .map((p, i) => ({ ...p, rank: i + 1 }))
    .sort((a, b) => {
      const score = (p: WindfallPath) => {
        if (p.id === "proof-ledger-137") return -1;
        const logScore = logExpectedValueScore(p.netEth);
        if (p.recoverableToday && (p.category === "l1_eth" || p.category === "l2_eth")) {
          return 10_000 + logScore * 100 + p.netUsd * 0.01;
        }
        if (p.category === "l1_eth" || p.category === "l2_eth") return 1_000 + logScore * 100 + p.netUsd * 0.01;
        if (p.category === "ledger_excal" || p.category === "attestation") return 100 + logScore;
        if (p.category === "grant_potential") return 10 + p.netUsd * 0.0001;
        return logScore;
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
      "Set TREASURE_BRIDGE_PRIVATE_KEY if vault key available",
      "Fund operator ~0.00013 ETH OR withdraw zkSync dust first",
      "Submit NSF SBIR Project Pitch (portal — human)",
      "Replace Example rows in investor-crm.csv",
      "AQAI_OUTREACH_LIVE=1 for .eml outbox",
    ],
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
    todayEth > 0 ? "MICRO_DUST_WINDFALL" : netEth > 0 ? "MICRO_DUST_WINDFALL" : "EVIDENCE_ONLY";

  const l1TransferGas = (input.l1WeiPerGas ?? FALLBACK_L1_WEI_PER_GAS) * ENGINE_GAS.l1Transfer;
  const aggregateDustWei =
    (input.vacuumStockWei ?? parseWei(LAST_VACUUM_NET_WEI)) +
    input.vaultZkWei +
    input.skyntPortfolioL1Wei +
    input.vaultL1Wei +
    (input.skyntBaseWei ?? 0n) +
    (input.legacyVaultBaseWei ?? 0n) +
    (input.legacyVaultL1Wei ?? 0n);

  const logScale = buildLogScaleSection({
    paths: paths.map((p) => ({
      id: p.id,
      netEth: p.netEth,
      recoverableToday: p.recoverableToday,
      category: p.category,
    })),
    aggregateDustWei,
    gasPerPassWei: l1TransferGas,
    ethUsd,
  });

  const honestSummary =
    todayEth > 0
      ? `Honest windfall today: ~${todayEth.toFixed(6)} ETH (~$${ethToUsd(todayEth, ethUsd)}) recoverable with documented keys. Log-scaled multi-pass projection ~${logScale.recoveryCurve.projectedTotalEth.toFixed(6)} ETH (~$${logScale.recoveryCurve.projectedTotalUsd}) — capped at micro-dust stock, not 137 ETH. Grants ($${grantUsd.toLocaleString()} potential) require human submission.`
      : `No L1 windfall without vault key or operator gas. Documented micro-dust ~${netEth.toFixed(6)} ETH (~$${ethToUsd(netEth, ethUsd)}). Log-scaled cap ~${logScale.recoveryCurve.projectedTotalEth.toFixed(6)} ETH. 137 ETH remains proof-ledger only. Grant pipeline is the real upside.`;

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
        "live RPC balances",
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
      aqaiFunding: "/treasure/aqai-funding-outreach.json",
    },
    logScale,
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
    `Log-scaled projection: ${hunt.logScale.recoveryCurve.projectedTotalEth} ETH ($${hunt.logScale.recoveryCurve.projectedTotalUsd}) — ${hunt.logScale.recoveryCurve.multiPassPlan.passes.length} passes`,
    `Recoverable TODAY: ${hunt.totals.recoverableTodayEth} ETH ($${hunt.totals.recoverableTodayUsd})`,
    `Grant potential: $${hunt.totals.grantPotentialUsd.toLocaleString()} (not on-chain)`,
    `137 ETH proof-ledger: EXCLUDED ($${ethToUsd(CANONICAL_BOOTY_ETH, ETH_USD_ORACLE)} attestation only)`,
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
