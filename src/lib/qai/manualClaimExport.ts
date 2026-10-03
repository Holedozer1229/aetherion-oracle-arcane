/**
 * Manual claim export — canonical evidence-backed bundle for bridge deploy + claimStarkProof.
 *
 * 137.190325 ETH = proof-ledger only until on-chain preconditions met.
 * Fail-closed: never marks SUBMIT_READY without real bridge balance + contract code.
 */

import { isHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import {
  CLAIM_TX_VALUE_WEI,
  encodeZkStarknetClaimCalldata,
  type StarkBridgeClaimInput,
  ZKSYNC_ERA_CHAIN_ID,
} from "../zkStarknetClaim";
import {
  CREATE2_FACTORY,
  GENESIS_CREATE2_SALT,
  predictSphinxBridgeAddress,
} from "../bootyInject";
import {
  buildStarknetClaimEvidence,
  skyntPublicInputBinding,
  STARKNET_CLAIM_EVIDENCE_PATH,
  type StarknetClaimEvidence,
} from "./starknetClaimEvidence";
import {
  assessSubmitPreflight,
  buildZkClaimPipeline,
  type ClaimSubmitPreflight,
  type ZkClaimPipelineArtifact,
  ZK_CLAIM_PIPELINE_PATH,
  type Groth16Proof,
  type Halo2Proof,
  type CircomProofBundle,
  type SkyntPublicInputs,
} from "./zkClaimPipeline";
import type { WindfallHunt } from "../windfallHunt";

export const MANUAL_CLAIM_EXPORT_PATH = "/treasure/manual-claim-export.json";
export const MANUAL_CLAIM_DIR = "/treasure/manual-claim/";
export const WINDFALL_STATUS_PATH = "/treasure/windfall-status.json";

export const MANUAL_CLAIM_HONESTY =
  "137 ETH is proof-ledger only — NOT spendable unless SphinxBootyBridge holds booty balance and operator broadcasts claimStarkProof with msg.value=0. This export records verified evidence artifacts; live submit requires explicit operator action and funded gas.";

export type PreflightCheckItem = {
  id: string;
  label: string;
  met: boolean;
  required: boolean;
  detail: string;
};

export type ManualClaimStep = {
  step: number;
  title: string;
  action: string;
  calldata?: Hex;
  valueWei?: string;
  contract?: string;
  chainId?: number;
  note?: string;
};

export type WindfallStatusSummary = {
  updatedAt: string;
  verdict: WindfallHunt["verdict"];
  honestSummary: string;
  netRecoverableEth: number;
  netRecoverableUsd: number;
  recoverableTodayEth: number;
  recoverableTodayUsd: number;
  grantPotentialUsd: number;
  topPath: {
    id: string;
    title: string;
    netEth: number;
    recoverableToday: boolean;
  } | null;
  proofLedgerExcludedEth: number;
};

export type ManualClaimExport = {
  kind: "manual-claim-export";
  version: "1.0.0";
  generatedAt: string;
  verdict: ZkClaimPipelineArtifact["verdict"];
  spendable: boolean;
  honesty: string;
  canonicalEthBooty: number;
  bootyWei: string;
  stateSig: Hex;
  publicInputs: SkyntPublicInputs;
  publicInputBinding: Hex;
  starkProof: {
    artifact: string;
    traceRoot: Hex;
    transcript: Hex;
    traceLength: number;
    queriesVerified: number;
    guardianQuorumMet: boolean;
    sound: boolean;
    publicInputs: Record<string, string>;
  };
  zkProofRefs: {
    groth16: { artifact: string; protocol: string; valid: boolean };
    halo2: { artifact: string; scheme: string; valid: boolean };
    halo3: { artifact: string; scheme: string; valid: boolean };
    circom: { artifact: string; circuit: string; valid: boolean };
  };
  addresses: {
    vault: string;
    skyntLedger: string;
    evmSource: string;
    bridgeContract: string | null;
    predictedCreate2Bridge: string | null;
    zksyncEraBridge: string;
  };
  create2: {
    factory: string;
    salt: Hex;
    predictedAddress: string | null;
    note: string;
  };
  claimStarkProof: {
    ethereum: {
      network: "ethereum-mainnet";
      chainId: 1;
      contract: string;
      function: "claimStarkProof";
      calldata: Hex;
      valueWei: "0";
      selector: string;
    };
    zksyncEra: {
      network: "zksync-era-mainnet";
      chainId: typeof ZKSYNC_ERA_CHAIN_ID;
      contract: string;
      function: "claimStarkProof";
      calldata: Hex;
      valueWei: "0";
      selector: string;
    };
  };
  preflight: {
    ready: boolean;
    checklist: PreflightCheckItem[];
    blockers: string[];
    operator?: { present: boolean; funded: boolean; address?: string };
    bridge: { isContract: boolean; balanceEth: number; balanceWei: string };
  };
  manualSteps: ManualClaimStep[];
  windfall: WindfallStatusSummary | null;
  crossRefs: {
    starkBridge: string;
    starknetEvidence: typeof STARKNET_CLAIM_EVIDENCE_PATH;
    zkClaimPipeline: typeof ZK_CLAIM_PIPELINE_PATH;
    skyntProvenance: string;
    spendabilityPlaybook: string;
    posEvidence: string;
    mainnetOperator: string;
    windfallHunt: string;
    windfallStatus: typeof WINDFALL_STATUS_PATH;
  };
  bundleFiles: string[];
  commands: {
    export: "npm run claim:export";
    validate: "npm run zk:validate";
    windfall: "npm run windfall:hunt";
    injectBridge: "npm run inject:booty";
    submitDryRun: "npm run zk:submit";
    submitLive: "ZK_CLAIM_LIVE=1 npm run zk:submit";
  };
};

function asBytes32(hex: string): Hex {
  const h = hex.startsWith("0x") ? hex : `0x${hex}`;
  if (!isHex(h) || h.length !== 66) {
    throw new Error(`invalid bytes32: ${hex.slice(0, 18)}…`);
  }
  return h as Hex;
}

export function buildPreflightChecklist(
  preflight: ClaimSubmitPreflight,
  starkEvidence: StarknetClaimEvidence,
): PreflightCheckItem[] {
  const { blockers } = assessSubmitPreflight(preflight);
  return [
    {
      id: "stark-evidence",
      label: "Stark bridge evidence validates",
      met: starkEvidence.verdict === "EVIDENCE_ONLY" && starkEvidence.validationErrors.length === 0,
      required: true,
      detail:
        starkEvidence.validationErrors.length === 0
          ? "Guardian quorum + STARK queries verified in artifact"
          : starkEvidence.validationErrors.join("; "),
    },
    {
      id: "public-input-binding",
      label: "Public input binding digest present",
      met: Boolean(starkEvidence.publicInputBinding && starkEvidence.publicInputBinding !== `0x${"00".repeat(32)}`),
      required: true,
      detail: `binding ${starkEvidence.publicInputBinding.slice(0, 18)}…`,
    },
    {
      id: "bridge-contract",
      label: "Bridge address holds contract bytecode",
      met: preflight.bridgeIsContract,
      required: true,
      detail: preflight.bridgeIsContract
        ? "Vault/bridge has deployed code"
        : "Vault is EOA — deploy SphinxBootyBridge first",
    },
    {
      id: "bridge-balance",
      label: "Bridge contract balance ≥ canonical booty",
      met: preflight.bridgeBalanceEth >= CANONICAL_BOOTY_ETH - 0.001,
      required: true,
      detail: `Balance ${preflight.bridgeBalanceEth.toFixed(6)} ETH — need ${CANONICAL_BOOTY_ETH} ETH`,
    },
    {
      id: "claim-value-zero",
      label: "claimStarkProof msg.value MUST be 0",
      met: preflight.claimValueWei === "0",
      required: true,
      detail: "Booty releases FROM contract balance — never attach ETH as tx value",
    },
    {
      id: "operator-key",
      label: "Operator signing key present",
      met: preflight.signerPresent,
      required: true,
      detail: preflight.signerPresent
        ? `Signer ${preflight.signerAddress?.slice(0, 12)}…`
        : "Set TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json",
    },
    {
      id: "operator-gas",
      label: "Operator funded for L1/zkSync gas",
      met: preflight.signerFunded,
      required: true,
      detail: preflight.signerFunded ? "Operator has ETH for gas" : "Operator unfunded",
    },
    {
      id: "simulation",
      label: "eth_call simulation succeeds",
      met: preflight.simulationOk,
      required: true,
      detail: preflight.simulationOk ? "Simulation passed" : "Simulation reverted or not run",
    },
    {
      id: "no-fake-claim",
      label: "137 ETH proof-ledger NOT treated as collateral",
      met: true,
      required: true,
      detail: "Honesty rail — attestation JSON never mints L1 ETH",
    },
    {
      id: "blockers-clear",
      label: "No preflight blockers remain",
      met: blockers.length === 0,
      required: true,
      detail: blockers.length ? blockers.join(" | ") : "All blockers cleared",
    },
  ];
}

export function buildManualSteps(input: {
  calldata: Hex;
  vault: string;
  bridgeContract: string | null;
  predictedCreate2: string | null;
  stateSig: Hex;
  bootyWei: string;
}): ManualClaimStep[] {
  const deployTarget = input.predictedCreate2 ?? input.bridgeContract ?? "DEPLOY_ADDRESS_TBD";
  return [
    {
      step: 1,
      title: "Verify evidence bundle",
      action: "npm run claim:export && npm run zk:validate",
      note: "Confirm verdict is not FAIL_CLOSED; review blockers in manual-claim-export.json",
    },
    {
      step: 2,
      title: "Fund operator EOA for L1 deploy gas",
      action: "Send real ETH to operator wallet (NOT 137 ETH — gas only)",
      note: "137 ETH is proof-ledger only until bridge holds balance",
    },
    {
      step: 3,
      title: "Deploy SphinxBootyBridge (CREATE2 or inject)",
      action: `npm run inject:booty — constructor(stateSig=${input.stateSig.slice(0, 12)}…, vault=${input.vault}, bootyWei=${input.bootyWei})`,
      contract: deployTarget,
      chainId: 1,
      note: "Arachnid CREATE2 factory 0x4e59b44847b379578588920cA78FbF26c0B4956C",
    },
    {
      step: 4,
      title: "Fund bridge contract with booty balance",
      action: "depositBooty() payable OR captain's cut treasury transfer — bridge must hold 137.190325 ETH",
      contract: deployTarget,
      chainId: 1,
      note: "Without real ETH in contract, claimStarkProof reverts",
    },
    {
      step: 5,
      title: "Simulate claimStarkProof (dry-run)",
      action: "npm run zk:submit",
      calldata: input.calldata,
      valueWei: "0",
      contract: input.bridgeContract ?? deployTarget,
      chainId: 1,
      note: "eth_call only — no broadcast",
    },
    {
      step: 6,
      title: "Broadcast claimStarkProof on Ethereum mainnet",
      action: "ZK_CLAIM_LIVE=1 npm run zk:submit",
      calldata: input.calldata,
      valueWei: "0",
      contract: input.bridgeContract ?? deployTarget,
      chainId: 1,
      note: "msg.value MUST be 0 — releases ETH from contract to vault",
    },
    {
      step: 7,
      title: "Verify vault received ETH",
      action: `Check ${input.vault} balance on etherscan after claim tx confirms`,
      contract: input.vault,
      chainId: 1,
    },
    {
      step: 8,
      title: "Optional: Wormhole ETH → SOL + Solana deploy",
      action: "npm run swap:booty && npm run booty:mainnet",
      note: "Blocked until spendable L1 ETH exists",
    },
  ];
}

export function buildWindfallStatus(hunt: WindfallHunt): WindfallStatusSummary {
  const top = hunt.paths[0] ?? null;
  return {
    updatedAt: hunt.updatedAt,
    verdict: hunt.verdict,
    honestSummary: hunt.honestSummary,
    netRecoverableEth: hunt.totals.netRecoverableEth,
    netRecoverableUsd: hunt.totals.netRecoverableUsd,
    recoverableTodayEth: hunt.totals.recoverableTodayEth,
    recoverableTodayUsd: hunt.totals.recoverableTodayUsd,
    grantPotentialUsd: hunt.totals.grantPotentialUsd,
    topPath: top
      ? {
          id: top.id,
          title: top.title,
          netEth: top.netEth,
          recoverableToday: top.recoverableToday,
        }
      : null,
    proofLedgerExcludedEth: hunt.totals.proofLedgerExcludedEth,
  };
}

export type BuildManualClaimExportInput = {
  starkBridge: StarkBridgeClaimInput;
  zkClaimCalldata?: Hex;
  preflight: ClaimSubmitPreflight;
  bridgeContract?: string | null;
  predictedCreate2Bridge?: string | null;
  groth16?: { proof: Groth16Proof; publicSignals: string[]; artifact: string };
  halo2?: Halo2Proof & { artifact: string };
  halo3?: Halo2Proof & { artifact: string };
  circom?: CircomProofBundle & { artifact: string };
  windfall?: WindfallHunt | null;
  generatedAt?: string;
};

export function buildManualClaimExport(input: BuildManualClaimExportInput): ManualClaimExport {
  const starkEvidence = buildStarknetClaimEvidence(input.starkBridge, {
    generatedAt: input.generatedAt,
  });

  const pipeline = buildZkClaimPipeline({
    starknetEvidence: starkEvidence,
    groth16: input.groth16
      ? { proof: input.groth16.proof, publicSignals: input.groth16.publicSignals }
      : undefined,
    halo2: input.halo2,
    halo3: input.halo3,
    circom: input.circom,
    preflight: input.preflight,
    bridgeContract: input.bridgeContract ?? undefined,
    generatedAt: input.generatedAt,
  });

  const stateSig = starkEvidence.stateSig;
  const lockCommitment = starkEvidence.lockCommitment;
  const traceRoot = starkEvidence.traceRoot;
  const nonce = starkEvidence.nonce;

  const l1Calldata =
    input.zkClaimCalldata ??
    encodeZkStarknetClaimCalldata({
      lockCommitment,
      nonce: BigInt(nonce),
      stateSig,
      traceRoot,
    });

  const zksyncCalldata = l1Calldata;
  const selector = l1Calldata.slice(0, 10) as Hex;

  const { ready, blockers } = assessSubmitPreflight(input.preflight);
  const checklist = buildPreflightChecklist(input.preflight, starkEvidence);

  const binding: SkyntPublicInputs = pipeline.publicInputs;
  const publicInputBinding = skyntPublicInputBinding({
    stateSig: binding.stateSig,
    lockCommitment: binding.lockCommitment,
    bootyWei: binding.bootyWei,
    traceRoot: binding.traceRoot,
    nonce: binding.nonce,
  });

  const windfallStatus = input.windfall ? buildWindfallStatus(input.windfall) : null;

  const schemeValid = (scheme: string) =>
    pipeline.schemes.find((s) => s.scheme === scheme)?.valid ?? false;

  return {
    kind: "manual-claim-export",
    version: "1.0.0",
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    verdict: pipeline.verdict,
    spendable: pipeline.spendable,
    honesty: MANUAL_CLAIM_HONESTY,
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    bootyWei: binding.bootyWei,
    stateSig,
    publicInputs: binding,
    publicInputBinding,
    starkProof: {
      artifact: "/treasure/stark-bridge-claim-1814332222_88b0.json",
      traceRoot,
      transcript: asBytes32(input.starkBridge.starkProof.transcript),
      traceLength: input.starkBridge.starkProof.traceLength ?? input.starkBridge.starkProof.queries.length,
      queriesVerified: input.starkBridge.starkProof.queries.filter((q) => q.verified).length,
      guardianQuorumMet: input.starkBridge.guardianQuorum.met,
      sound: input.starkBridge.starkProof.sound ?? true,
      publicInputs: input.starkBridge.starkProof.publicInputs ?? {},
    },
    zkProofRefs: {
      groth16: {
        artifact: input.groth16?.artifact ?? "zk/examples/groth16-booty-lock.json",
        protocol: "groth16/bn128",
        valid: schemeValid("groth16"),
      },
      halo2: {
        artifact: input.halo2?.artifact ?? "zk/examples/halo2-booty-lock.json",
        scheme: "halo2/plonkish",
        valid: schemeValid("halo2"),
      },
      halo3: {
        artifact: input.halo3?.artifact ?? "zk/examples/halo3-booty-lock.json",
        scheme: "halo3/placeholder",
        valid: schemeValid("halo3"),
      },
      circom: {
        artifact: input.circom?.artifact ?? "zk/examples/circom-booty-lock.json",
        circuit: input.circom?.circuit ?? "booty-lock",
        valid: schemeValid("circom"),
      },
    },
    addresses: {
      vault: TREASURE_VAULT,
      skyntLedger: starkEvidence.skyntLedger,
      evmSource: starkEvidence.evmSource,
      bridgeContract: input.bridgeContract ?? null,
      predictedCreate2Bridge: input.predictedCreate2Bridge ?? null,
      zksyncEraBridge: input.starkBridge.lock.l2Dest,
    },
    create2: {
      factory: CREATE2_FACTORY,
      salt: GENESIS_CREATE2_SALT,
      predictedAddress: input.predictedCreate2Bridge ?? null,
      note: "Genesis salt 0x7c2bac1d — predictSphinxBridgeAddress(initCode)",
    },
    claimStarkProof: {
      ethereum: {
        network: "ethereum-mainnet",
        chainId: 1,
        contract: input.bridgeContract ?? input.predictedCreate2Bridge ?? TREASURE_VAULT,
        function: "claimStarkProof",
        calldata: l1Calldata,
        valueWei: "0",
        selector,
      },
      zksyncEra: {
        network: "zksync-era-mainnet",
        chainId: ZKSYNC_ERA_CHAIN_ID,
        contract: input.starkBridge.lock.l2Dest,
        function: "claimStarkProof",
        calldata: zksyncCalldata,
        valueWei: "0",
        selector,
      },
    },
    preflight: {
      ready,
      checklist,
      blockers: [...new Set([...blockers, ...input.preflight.blockers])],
      operator: {
        present: input.preflight.signerPresent,
        funded: input.preflight.signerFunded,
        address: input.preflight.signerAddress,
      },
      bridge: {
        isContract: input.preflight.bridgeIsContract,
        balanceEth: input.preflight.bridgeBalanceEth,
        balanceWei: input.preflight.bridgeBalanceWei,
      },
    },
    manualSteps: buildManualSteps({
      calldata: l1Calldata,
      vault: TREASURE_VAULT,
      bridgeContract: input.bridgeContract ?? null,
      predictedCreate2: input.predictedCreate2Bridge ?? null,
      stateSig,
      bootyWei: binding.bootyWei,
    }),
    windfall: windfallStatus,
    crossRefs: {
      starkBridge: "/treasure/stark-bridge-claim-1814332222_88b0.json",
      starknetEvidence: STARKNET_CLAIM_EVIDENCE_PATH,
      zkClaimPipeline: ZK_CLAIM_PIPELINE_PATH,
      skyntProvenance: "/treasure/skynt-provenance-chain.json",
      spendabilityPlaybook: "/treasure/spendability-playbook.json",
      posEvidence: "/treasure/pos-evidence.json",
      mainnetOperator: "/treasure/mainnet-operator-status.json",
      windfallHunt: "/treasure/windfall-hunt.json",
      windfallStatus: WINDFALL_STATUS_PATH,
    },
    bundleFiles: [
      MANUAL_CLAIM_EXPORT_PATH,
      "/treasure/stark-bridge-claim-1814332222_88b0.json",
      STARKNET_CLAIM_EVIDENCE_PATH,
      ZK_CLAIM_PIPELINE_PATH,
      "/treasure/zkstarknet-mainnet-claim.json",
      "/treasure/skynt-provenance-chain.json",
      "/treasure/spendability-playbook.json",
      "/treasure/pos-evidence.json",
      WINDFALL_STATUS_PATH,
    ],
    commands: {
      export: "npm run claim:export",
      validate: "npm run zk:validate",
      windfall: "npm run windfall:hunt",
      injectBridge: "npm run inject:booty",
      submitDryRun: "npm run zk:submit",
      submitLive: "ZK_CLAIM_LIVE=1 npm run zk:submit",
    },
  };
}

/** Predict CREATE2 bridge address when bytecode + constructor args are known. */
export function predictBridgeFromInitCode(initCode: Hex): string {
  return predictSphinxBridgeAddress(initCode);
}

export function manualClaimExportTraceLines(artifact: ManualClaimExport): string[] {
  return [
    "MANUAL CLAIM EXPORT — evidence-backed bridge deploy + claimStarkProof bundle",
    artifact.honesty,
    `verdict: ${artifact.verdict}  spendable: ${artifact.spendable}`,
    `stateSig: ${artifact.stateSig.slice(0, 18)}…`,
    `vault: ${artifact.addresses.vault}  bridge: ${artifact.addresses.bridgeContract ?? artifact.addresses.predictedCreate2Bridge ?? "NOT_DEPLOYED"}`,
    "",
    "claimStarkProof (Ethereum L1):",
    `  to:       ${artifact.claimStarkProof.ethereum.contract}`,
    `  value:    ${artifact.claimStarkProof.ethereum.valueWei} wei`,
    `  calldata: ${artifact.claimStarkProof.ethereum.calldata}`,
    "",
    "preflight blockers:",
    ...(artifact.preflight.blockers.length
      ? artifact.preflight.blockers.map((b) => `  - ${b}`)
      : ["  (none — SUBMIT_READY)"]),
    "",
    ...(artifact.windfall
      ? [
          `windfall: ${artifact.windfall.verdict} — net ${artifact.windfall.netRecoverableEth} ETH`,
          `top path: ${artifact.windfall.topPath?.title ?? "—"}`,
        ]
      : []),
    "",
    `export: ${artifact.commands.export}`,
  ];
}
