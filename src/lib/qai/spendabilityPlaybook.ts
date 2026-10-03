/**
 * Spendability playbook — honest paths from 137 ETH proof-ledger to L1 spendability.
 *
 * 137.190325 ETH is SKYNT / stark-bridge PROOF-LEDGER only — NOT spendable on L1.
 * Proof artifacts may attest lineage; they are never on-chain collateral.
 * Bitcoin genesis (1A1zP1…) is attestation only — NEVER sweep or claim.
 */

import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "../pirateTreasureFunding";
import { EXCAL_CREATE2_PREDICTED, CREATE2_FACTORY, CREATE2_SALT_SHORT } from "../eip7949Excal";
import {
  ENGINE_GAS,
  FALLBACK_L1_WEI_PER_GAS,
  LAST_VACUUM_NET_WEI,
  parseWei,
  weiToEth,
} from "../engineSelfFund";
import { SKYNT_LEDGER_ADDR, SKYNT_SOURCE_WALLET, CLAIM_TX_VALUE_WEI } from "../zkStarknetClaim";
import {
  BITCOIN_GENESIS_ADDRESS,
  PROVENANCE_CHAIN_PATH,
  UNIFIED_STATE_SIG,
} from "../skyntProvenance";
import { SOLANA_DERIVED_EVM } from "../liveMainnetLedger";
import { ATTESTATION_CREDIT_CAP_EXCAL, GENESIS_LOAN_HONESTY } from "../genesisLoanMechanisms";
import { TETRA_POW_PATH } from "../tetraPow";

export const SPENDABILITY_PLAYBOOK_PATH = "/treasure/spendability-playbook.json";

/** Aave V3 mainnet WETH max LTV (~82.5%) — illustrative; live pool params vary. */
export const AAVE_WETH_LTV_BPS = 8250;
export const BPS = 10_000n;

export type SpendabilityPathId =
  | "external-operator-funding"
  | "zksync-vault-dust-withdraw"
  | "vacuum-leftover-stock"
  | "self-compound-berth"
  | "genesis-attestation-loan"
  | "aave-weth-collateral-borrow"
  | "kelp-restaking"
  | "stark-bridge-claim"
  | "excal-create2-deploy"
  | "proof-ledger-as-collateral"
  | "bitcoin-genesis-sweep";

export type PathFeasibility = "viable-with-real-funds" | "micro-dust-only" | "attestation-only" | "blocked" | "refused";

export type SpendabilityPath = {
  rank: number;
  id: SpendabilityPathId;
  title: string;
  feasibility: PathFeasibility;
  canUnlock137Eth: false;
  requiresExternalFunding: boolean;
  repoIntegration: boolean;
  summary: string;
  prerequisites: string[];
  /** What operator must supply — honest numbers, not promises. */
  requirements: {
    operatorL1Eth?: number;
    collateralEth?: number;
    borrowEth?: number;
    vaultKey?: boolean;
    liveEnvFlag?: string;
    artifact?: string;
  };
  blockers: string[];
  nextCommands: string[];
  honesty: {
    proofLedgerNotCollateral: true;
    neverSweepGenesis?: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export type ProofLedgerAudit = {
  canonicalEth: number;
  classification: "proof_ledger_only";
  spendableOnL1: false;
  stateSig: string;
  skyntLedger: string;
  vault: string;
  skyntPortfolio: string;
  onChainL1TxFound: number;
  provenanceVerdict: string;
  artifacts: string[];
};

export type L1RealityAudit = {
  vaultL1Eth: number;
  vaultZkEth: number;
  operatorL1Eth: number;
  skyntPortfolioL1Eth: number;
  vacuumStockEth: number;
  spendableCanonical: false;
  create2Predicted: string;
  create2HasCode: boolean;
  create2WeiEth: number;
  operatorAddress: string;
  gapEth: number;
  gapUsd: number;
};

export type TetraCrossRef = {
  artifact: typeof TETRA_POW_PATH;
  tipHash: string | null;
  predictedL1: string;
  excalNodeMatchesCreate2: boolean;
  note: string;
};

export type SpendabilityPlaybook = {
  kind: "spendability-playbook";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: "NOT_SPENDABLE" | "MICRO_GAS_ONLY" | "PATH_REQUIRES_EXTERNAL_COLLATERAL";
  honestSummary: string;
  proofLedger: ProofLedgerAudit;
  l1Reality: L1RealityAudit;
  tetraCrossRef: TetraCrossRef | null;
  paths: SpendabilityPath[];
  rankedByFeasibility: SpendabilityPathId[];
  operatorPlan: {
    minimumL1GasEth: number;
    minimumL1GasUsd: number;
    /** WETH to deposit on Aave to borrow minimum gas (illustrative 80% LTV). */
    aaveCollateralForMinGasEth: number;
    aaveBorrowForMinGasEth: number;
    zksyncDustRecoverableEth: number;
    vacuumStockEth: number;
    combinedMicroEth: number;
    unlocks137Eth: false;
    note: string;
  };
  blockers: string[];
  next: string[];
  honesty: {
    doesNotMint137Eth: true;
    notSpendableL1Eth: true;
    proofLedgerNotCollateral: true;
    bitcoinGenesisAttestationOnly: true;
    kelpNotIntegrated: true;
    note: string;
  };
};

export type SpendabilityProbe = {
  vaultL1Wei: bigint;
  vaultZkWei: bigint;
  operatorL1Wei: bigint;
  skyntPortfolioL1Wei: bigint;
  vacuumStockWei?: bigint;
  create2HasCode: boolean;
  create2Wei: bigint;
  operatorAddress?: string;
  provenance?: {
    stateSig: string;
    verdict: string;
    onChainL1TxFound?: number;
  };
  tetra?: {
    tipHash: string;
    predictedL1: string;
    excalNodeMatchesCreate2: boolean;
  } | null;
  l1WeiPerGas?: bigint;
  live?: boolean;
  updatedAt?: string;
};

/** Minimum L1 gas for one empty CREATE2 deploy at current/fallback gas price. */
export function minimumDeployGasEth(l1WeiPerGas = FALLBACK_L1_WEI_PER_GAS): number {
  const cost = ENGINE_GAS.l1Deploy * l1WeiPerGas;
  return weiToEth(cost);
}

/** Collateral needed to borrow `borrowEth` at given LTV (bps). */
export function aaveCollateralRequired(borrowEth: number, ltvBps = AAVE_WETH_LTV_BPS): number {
  if (borrowEth <= 0 || ltvBps <= 0) return 0;
  return borrowEth / (ltvBps / Number(BPS));
}

export function buildSpendabilityPaths(input: {
  minGasEth: number;
  vaultZkEth: number;
  vacuumStockEth: number;
  operatorL1Eth: number;
}): SpendabilityPath[] {
  const aaveCollateral = aaveCollateralRequired(input.minGasEth);
  const microCombined = input.vaultZkEth + input.vacuumStockEth + input.operatorL1Eth;

  const paths: SpendabilityPath[] = [
    {
      rank: 1,
      id: "external-operator-funding",
      title: "External operator funding (real ETH)",
      feasibility: "viable-with-real-funds",
      canUnlock137Eth: false,
      requiresExternalFunding: true,
      repoIntegration: true,
      summary:
        "Fund the operator EOA with real L1 ETH. Enables CREATE2 deploy, bridge inject, and zkSync finalize — but does NOT mint 137 ETH.",
      prerequisites: ["Operator wallet with ≥ minimum deploy gas", "Optional: vault EOA key for zkSync dust"],
      requirements: {
        operatorL1Eth: input.minGasEth,
        artifact: "/treasure/mainnet-operator-status.json",
      },
      blockers:
        input.operatorL1Eth >= input.minGasEth
          ? ["137 ETH still proof-ledger — gas alone does not release canonical booty."]
          : [`Operator has ${input.operatorL1Eth.toFixed(6)} ETH — need ~${input.minGasEth.toFixed(4)} ETH for one CREATE2 deploy.`],
      nextCommands: ["Fund operator EOA", "npm run mainnet", "EXCAL_LIVE=1 npm run excal:create2"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Real ETH from outside the proof chain is the only honest way to pay L1 gas today.",
      },
    },
    {
      rank: 2,
      id: "zksync-vault-dust-withdraw",
      title: "zkSync vault dust → L1 (own vault key)",
      feasibility: microCombined > 0 ? "micro-dust-only" : "blocked",
      canUnlock137Eth: false,
      requiresExternalFunding: false,
      repoIntegration: true,
      summary: `Withdraw ~${input.vaultZkEth.toFixed(6)} ETH from vault on zkSync Era to L1. Micro-gas only.`,
      prerequisites: ["TREASURE_BRIDGE_PRIVATE_KEY for vault EOA", "L1 gas for finalize (or prefunded operator)"],
      requirements: {
        vaultKey: true,
        operatorL1Eth: input.minGasEth,
        artifact: "/treasure/claim-withdrawal-status.json",
      },
      blockers: [
        "Signer is not vault — cannot withdraw vault L2 balance without vault key.",
        `${CANONICAL_BOOTY_ETH} ETH is not in the vault zkSync balance.`,
      ],
      nextCommands: ["npm run claim:withdrawal", "Set TREASURE_BRIDGE_PRIVATE_KEY for vault EOA"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Recovers documented dust only — not the 137 ETH proof ledger.",
      },
    },
    {
      rank: 3,
      id: "vacuum-leftover-stock",
      title: "Vacuum leftover stock (one-shot ~0.007 ETH)",
      feasibility: input.vacuumStockEth > 0 ? "micro-dust-only" : "blocked",
      canUnlock137Eth: false,
      requiresExternalFunding: false,
      repoIntegration: true,
      summary: "Engine self-fund from documented vacuum net — stock, not a wage. Covers small L1 ops once.",
      prerequisites: ["Vault key or prefunded L1 gas", "Leftover still in documented well"],
      requirements: {
        operatorL1Eth: 0,
        artifact: "/treasure/engine-self-fund-day.json",
      },
      blockers: [
        "After one real sweep the well is empty.",
        "137 ETH ghost galleon excluded from vacuum loop.",
      ],
      nextCommands: ["npm run vacuum:dust:once", "npm run self-fund:day"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "LAST_VACUUM_NET_WEI is a one-shot stock — not recurring income.",
      },
    },
    {
      rank: 4,
      id: "self-compound-berth",
      title: "Self-compound CREATE2 berth loop",
      feasibility: "micro-dust-only",
      canUnlock137Eth: false,
      requiresExternalFunding: true,
      repoIntegration: true,
      summary: "Compound documented leftover into predetermined CREATE2 berth. 137 ETH explicitly excluded.",
      prerequisites: ["Extractable wei in compound loop", "L1 gas for deploy"],
      requirements: {
        operatorL1Eth: input.minGasEth,
        artifact: "/treasure/compound-status.json",
      },
      blockers: ["Ghost galleon 137 ETH not in compound loop.", "Signer 0 ETH — deploy fail-closed."],
      nextCommands: ["npm run compound:live"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Compounds own dust only — never the proof-ledger title.",
      },
    },
    {
      rank: 5,
      id: "genesis-attestation-loan",
      title: "Bitcoin genesis attestation loan (BIP-322 / BIP-173)",
      feasibility: "attestation-only",
      canUnlock137Eth: false,
      requiresExternalFunding: false,
      repoIntegration: true,
      summary: `Attestation credit up to ${ATTESTATION_CREDIT_CAP_EXCAL} EXCAL ledger units + vacuum gas facility. Never sweeps genesis.`,
      prerequisites: ["BIP-322 bundle sealed", "Vacuum stock for gas facility"],
      requirements: {
        artifact: "/treasure/genesis-loan-status.json",
      },
      blockers: [
        "Collateral is attestation structure — not UTXOs, not 137 ETH.",
        "EXCAL is not 1:1 BTC. Cannot deposit proof ledger on Aave.",
        "Never sweep 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa.",
      ],
      nextCommands: ["npm run self-fund:genesis-loan"],
      honesty: {
        proofLedgerNotCollateral: true,
        neverSweepGenesis: true,
        doesNotMint137Eth: true,
        note: GENESIS_LOAN_HONESTY,
      },
    },
    {
      rank: 6,
      id: "aave-weth-collateral-borrow",
      title: "Aave V3 WETH collateralized borrow",
      feasibility: "viable-with-real-funds",
      canUnlock137Eth: false,
      requiresExternalFunding: true,
      repoIntegration: false,
      summary: `Deposit real WETH/stETH as collateral → borrow ETH for gas. Proof ledger is NOT accepted as collateral.`,
      prerequisites: [
        `≥ ${aaveCollateral.toFixed(4)} WETH (real, in wallet) to borrow ~${input.minGasEth.toFixed(4)} ETH at ~${AAVE_WETH_LTV_BPS / 100}% LTV`,
        "Healthy factor buffer above liquidation",
      ],
      requirements: {
        collateralEth: aaveCollateral,
        borrowEth: input.minGasEth,
      },
      blockers: [
        "No Aave integration in repo — operator must use app.aave.com manually.",
        "137 ETH proof-ledger cannot be deposited — no private key, no on-chain balance.",
        "Borrowing requires pre-existing real collateral unrelated to SKYNT attestations.",
      ],
      nextCommands: [
        "Acquire real WETH separately",
        "Deposit on Aave V3 Ethereum",
        `Borrow ~${input.minGasEth.toFixed(4)} ETH for deploy gas`,
      ],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Aave accepts on-chain assets only. Attestation JSON is not collateral.",
      },
    },
    {
      rank: 7,
      id: "kelp-restaking",
      title: "Kelp / restaking (rsETH, ksETH derivatives)",
      feasibility: "blocked",
      canUnlock137Eth: false,
      requiresExternalFunding: true,
      repoIntegration: false,
      summary: "No Kelp, Lido, or restaking integration hooks in this repo. Would require real staked ETH first.",
      prerequisites: ["Real ETH to stake/restake", "Third-party Kelp/EigenLayer integration (not present)"],
      requirements: {},
      blockers: [
        "Zero Kelp/restaking code paths in aetherion-oracle-arcane.",
        "Proof ledger cannot be restaked — not on-chain.",
        "137 ETH title does not map to rsETH/ksETH balances.",
      ],
      nextCommands: ["Not applicable without new integration + real staked ETH"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Restaking paths require real staked ETH — not in-app proof artifacts.",
      },
    },
    {
      rank: 8,
      id: "stark-bridge-claim",
      title: "claimStarkProof (stark-bridge release)",
      feasibility: "blocked",
      canUnlock137Eth: false,
      requiresExternalFunding: true,
      repoIntegration: true,
      summary: "Release 137 ETH FROM contract balance via claimStarkProof (valueWei=0). Vault is EOA — no contract balance.",
      prerequisites: [
        "Deploy SphinxBootyBridge to vault",
        "Contract must hold 137 ETH (it does not)",
        "Valid stark proof + stateSig",
      ],
      requirements: {
        operatorL1Eth: input.minGasEth,
        liveEnvFlag: "INJECT_LIVE=1",
        artifact: "/treasure/zkstarknet-mainnet-claim.json",
      },
      blockers: [
        "Vault is EOA — claimStarkProof reverts.",
        "No 137 ETH on-chain in bridge contract.",
        "claim valueWei=0 — release from contract, not msg.value.",
      ],
      nextCommands: ["npm run inject:booty", "npm run claim:zkstarknet"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Software path exists; on-chain precondition (137 ETH in contract) is absent.",
      },
    },
    {
      rank: 9,
      id: "excal-create2-deploy",
      title: "EXCAL CREATE2 deploy (Tetra-PoW anchor)",
      feasibility: input.minGasEth > 0 ? "viable-with-real-funds" : "blocked",
      canUnlock137Eth: false,
      requiresExternalFunding: true,
      repoIntegration: true,
      summary: "Deploy CamelotScavenger at predicted CREATE2. Anchors attestation — does not mint 137 ETH.",
      prerequisites: [`~${input.minGasEth.toFixed(4)} ETH operator gas`, "EXCAL_LIVE=1 for broadcast"],
      requirements: {
        operatorL1Eth: input.minGasEth,
        liveEnvFlag: "EXCAL_LIVE=1",
        artifact: "/treasure/eip7949-excal.json",
      },
      blockers: ["CREATE2 has no code until funded deploy.", "137 ETH remains proof-ledger after deploy."],
      nextCommands: ["npm run excal:create2", "npm run tetra:mine"],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "CREATE2 deploy is an L1 anchor — not a mint of canonical booty.",
      },
    },
    {
      rank: 10,
      id: "proof-ledger-as-collateral",
      title: "Proof-ledger / stateSig as loan collateral",
      feasibility: "refused",
      canUnlock137Eth: false,
      requiresExternalFunding: false,
      repoIntegration: false,
      summary: "stateSig, SKYNT ledger, and stark-bridge JSON are attestation — not DeFi collateral.",
      prerequisites: [],
      requirements: {},
      blockers: [
        "No lender accepts keccak(stateSig) as on-chain collateral.",
        "137 ETH proof entries have no spendable L1 balance.",
        "SKYNT wallet txs not indexed on public Ethereum L1.",
      ],
      nextCommands: [],
      honesty: {
        proofLedgerNotCollateral: true,
        doesNotMint137Eth: true,
        note: "Attestation may support off-chain credit narratives — never on-chain collateral.",
      },
    },
    {
      rank: 11,
      id: "bitcoin-genesis-sweep",
      title: "Bitcoin genesis UTXO sweep (1A1zP1…)",
      feasibility: "refused",
      canUnlock137Eth: false,
      requiresExternalFunding: false,
      repoIntegration: true,
      summary: "REFUSED — genesis coinbase is unspendable by consensus. Attestation/narrative bridge only.",
      prerequisites: [],
      requirements: {},
      blockers: [
        "Bitcoin consensus makes genesis coinbase unspendable.",
        "No private key — attestation is costume, not control.",
        "Repo explicitly refuses sweep in genesisLoanMechanisms and umbrellaBackstop.",
      ],
      nextCommands: ["npm run self-fund:genesis-loan (attestation only)"],
      honesty: {
        proofLedgerNotCollateral: true,
        neverSweepGenesis: true,
        doesNotMint137Eth: true,
        note: `Never sweep ${BITCOIN_GENESIS_ADDRESS}. BIP-322 packages attestation — not spend authority.`,
      },
    },
  ];

  return paths.sort((a, b) => a.rank - b.rank);
}

export function buildSpendabilityPlaybook(probe: SpendabilityProbe): SpendabilityPlaybook {
  const l1WeiPerGas = probe.l1WeiPerGas ?? FALLBACK_L1_WEI_PER_GAS;
  const minGasEth = minimumDeployGasEth(l1WeiPerGas);
  const vaultL1Eth = weiToEth(probe.vaultL1Wei);
  const vaultZkEth = weiToEth(probe.vaultZkWei);
  const operatorL1Eth = weiToEth(probe.operatorL1Wei);
  const skyntPortfolioL1Eth = weiToEth(probe.skyntPortfolioL1Wei);
  const vacuumStockEth = weiToEth(parseWei(probe.vacuumStockWei ?? LAST_VACUUM_NET_WEI));
  const create2WeiEth = weiToEth(probe.create2Wei);
  const operatorAddress = probe.operatorAddress ?? SOLANA_DERIVED_EVM;
  const gapEth = Math.max(0, CANONICAL_BOOTY_ETH - vaultL1Eth);
  const gapUsd = gapEth * ETH_USD_ORACLE;

  const paths = buildSpendabilityPaths({
    minGasEth,
    vaultZkEth,
    vacuumStockEth,
    operatorL1Eth,
  });

  const rankedByFeasibility = paths.map((p) => p.id);
  const combinedMicroEth = vaultZkEth + vacuumStockEth + operatorL1Eth + vaultL1Eth;

  const blockers = [
    `${CANONICAL_BOOTY_ETH} ETH is proof-ledger / SKYNT only — not spendable L1 ETH.`,
    `Vault L1 ${vaultL1Eth.toFixed(6)} ETH + zkSync ${vaultZkEth.toFixed(6)} ETH ≠ canonical booty.`,
    `Operator ${operatorAddress} has ${operatorL1Eth.toFixed(6)} ETH on L1.`,
    probe.provenance?.onChainL1TxFound === 0
      ? "SKYNT wallet txs not on public Ethereum L1 — ledger-only."
      : null,
    !probe.create2HasCode ? "EXCAL CREATE2 predicted address has no code." : null,
    "No path converts proof-ledger attestations into 137 spendable L1 ETH without external real collateral or bridge contract funding.",
  ].filter(Boolean) as string[];

  let verdict: SpendabilityPlaybook["verdict"] = "NOT_SPENDABLE";
  if (combinedMicroEth >= minGasEth && operatorL1Eth >= minGasEth) {
    verdict = "MICRO_GAS_ONLY";
  } else if (operatorL1Eth < minGasEth && combinedMicroEth < minGasEth) {
    verdict = "PATH_REQUIRES_EXTERNAL_COLLATERAL";
  }

  const honestSummary =
    verdict === "NOT_SPENDABLE"
      ? `${CANONICAL_BOOTY_ETH} ETH remains proof-ledger only. Operator unfunded; no on-chain path unlocks canonical booty. Micro-dust (~${combinedMicroEth.toFixed(6)} ETH total documented) cannot bridge the ${gapEth.toFixed(3)} ETH gap.`
      : verdict === "MICRO_GAS_ONLY"
        ? `Micro-gas paths may fund small L1 ops (~${minGasEth.toFixed(4)} ETH deploy). ${CANONICAL_BOOTY_ETH} ETH still NOT spendable.`
        : `External real ETH or WETH collateral required for L1 gas. Proof ledger attests ${CANONICAL_BOOTY_ETH} ETH — does not provide it on-chain.`;

  const tetraCrossRef: TetraCrossRef | null = probe.tetra
    ? {
        artifact: TETRA_POW_PATH,
        tipHash: probe.tetra.tipHash,
        predictedL1: probe.tetra.predictedL1,
        excalNodeMatchesCreate2: probe.tetra.excalNodeMatchesCreate2,
        note: "Tetra-PoW tip → predicted CREATE2 cross-ref is evidence only. Does not mint or unlock 137 ETH.",
      }
    : null;

  const aaveCollateral = aaveCollateralRequired(minGasEth);

  return {
    kind: "spendability-playbook",
    version: "1.0.0",
    updatedAt: probe.updatedAt ?? new Date().toISOString(),
    mode: probe.live ? "live" : "dry-run",
    verdict,
    honestSummary,
    proofLedger: {
      canonicalEth: CANONICAL_BOOTY_ETH,
      classification: "proof_ledger_only",
      spendableOnL1: false,
      stateSig: probe.provenance?.stateSig ?? UNIFIED_STATE_SIG,
      skyntLedger: SKYNT_LEDGER_ADDR,
      vault: TREASURE_VAULT,
      skyntPortfolio: SKYNT_SOURCE_WALLET,
      onChainL1TxFound: probe.provenance?.onChainL1TxFound ?? 0,
      provenanceVerdict:
        probe.provenance?.verdict ??
        "PROOF-LOCKED — BTC/ETH genesis → SKYNT wallet → stateSig → 137 ETH; L1 release still required.",
      artifacts: [
        PROVENANCE_CHAIN_PATH,
        "/treasure/zkstarknet-mainnet-claim.json",
        "/treasure/stark-bridge-claim-1814332222_88b0.json",
        TETRA_POW_PATH,
      ],
    },
    l1Reality: {
      vaultL1Eth,
      vaultZkEth,
      operatorL1Eth,
      skyntPortfolioL1Eth,
      vacuumStockEth,
      spendableCanonical: false,
      create2Predicted: EXCAL_CREATE2_PREDICTED,
      create2HasCode: probe.create2HasCode,
      create2WeiEth,
      operatorAddress,
      gapEth,
      gapUsd,
    },
    tetraCrossRef,
    paths,
    rankedByFeasibility,
    operatorPlan: {
      minimumL1GasEth: minGasEth,
      minimumL1GasUsd: minGasEth * ETH_USD_ORACLE,
      aaveCollateralForMinGasEth: aaveCollateral,
      aaveBorrowForMinGasEth: minGasEth,
      zksyncDustRecoverableEth: vaultZkEth,
      vacuumStockEth,
      combinedMicroEth,
      unlocks137Eth: false,
      note: `Fund operator with ≥${minGasEth.toFixed(4)} ETH OR deposit ≥${aaveCollateral.toFixed(4)} WETH on Aave to borrow gas. claimStarkProof valueWei=${CLAIM_TX_VALUE_WEI}. None of this releases ${CANONICAL_BOOTY_ETH} ETH without bridge contract holding it.`,
    },
    blockers,
    next: [
      "npm run spendability:audit — refresh this playbook",
      "Fund operator EOA with real L1 ETH (simplest path)",
      "Set TREASURE_BRIDGE_PRIVATE_KEY for vault to recover zkSync dust",
      "npm run mainnet — full operator dry-run",
      "npm run inject:booty — deploy bridge (needs gas)",
      "Do NOT attempt genesis sweep — attestation only",
    ],
    honesty: {
      doesNotMint137Eth: true,
      notSpendableL1Eth: true,
      proofLedgerNotCollateral: true,
      bitcoinGenesisAttestationOnly: true,
      kelpNotIntegrated: true,
      note: "137 ETH is documented in proof artifacts only. L1 spendability requires real on-chain ETH from external funding, real DeFi collateral, or a bridge contract actually holding 137 ETH — none of which exist today.",
    },
  };
}

/** Trace lines for /chipset lab or CLI. */
export function spendabilityTraceLines(playbook: SpendabilityPlaybook): string[] {
  return [
    "SPENDABILITY PLAYBOOK — 137 ETH proof-ledger → L1 reality",
    `verdict:     ${playbook.verdict}`,
    `mode:        ${playbook.mode}`,
    `137 ETH:     ${playbook.proofLedger.canonicalEth} — ${playbook.proofLedger.classification} (NOT spendable L1)`,
    `vault L1:    ${playbook.l1Reality.vaultL1Eth.toFixed(6)} ETH`,
    `vault zk:    ${playbook.l1Reality.vaultZkEth.toFixed(6)} ETH`,
    `operator:    ${playbook.l1Reality.operatorAddress}  ${playbook.l1Reality.operatorL1Eth.toFixed(6)} ETH`,
    `gap:         ${playbook.l1Reality.gapEth.toFixed(3)} ETH (~$${playbook.l1Reality.gapUsd.toFixed(0)})`,
    `min gas:     ${playbook.operatorPlan.minimumL1GasEth.toFixed(4)} ETH (~$${playbook.operatorPlan.minimumL1GasUsd.toFixed(0)})`,
    `Aave coll:   ${playbook.operatorPlan.aaveCollateralForMinGasEth.toFixed(4)} WETH to borrow min gas`,
    `CREATE2:     ${playbook.l1Reality.create2Predicted}  code=${playbook.l1Reality.create2HasCode}`,
    ...playbook.paths.slice(0, 5).map((p) => `[${p.rank}] ${p.title} — ${p.feasibility}`),
    playbook.honesty.note,
  ];
}
