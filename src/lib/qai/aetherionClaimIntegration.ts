/**
 * Aetherion Bridge claim integration — STARK evidence → claimStarkProof calldata.
 * Compatible with starknetClaimEvidence / zkClaimPipeline when present on other branches.
 * Honesty: 137 ETH proof-ledger does NOT auto-fund bridge.
 */

import { isAddress, isHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { CLAIM_TX_VALUE_WEI, STARK_BRIDGE_CLAIM_PATH, validateStarkBridgeClaim, type StarkBridgeClaimInput } from "../zkStarknetClaim";
import {
  AETHERION_BRIDGE_ABI,
  AETHERION_DEPLOY_ARTIFACT_PATH,
  computeTetraAttestationRoot,
  encodeAetherionClaimCalldata,
  fetchTetraTipHash,
  ZERO_ATTESTATION,
} from "../aetherionBridge";
import { buildGlobalStandardsMetadata, type GlobalStandardsMetadata } from "../globalStandardsRegistry";

export const AETHERION_CLAIM_ARTIFACT_PATH = "/treasure/aetherion-claim-pipeline.json";

export type AetherionClaimPreflight = {
  signerPresent: boolean;
  signerFunded: boolean;
  bridgeIsContract: boolean;
  bridgeAddress: string;
  bridgeBalanceEth: number;
  tetraAttestationRoot: Hex;
  simulationOk: boolean;
  blockers: string[];
};

export type AetherionClaimArtifact = {
  kind: "aetherion-claim-pipeline";
  version: "1.0.0";
  generatedAt: string;
  verdict: "VALIDATED_EVIDENCE" | "SUBMIT_READY" | "FAIL_CLOSED";
  honesty: string;
  spendable: boolean;
  bridgeKind: "aetherion-bridge";
  canonicalEthBooty: number;
  publicInputs: {
    stateSig: Hex;
    lockCommitment: Hex;
    traceRoot: Hex;
    nonce: number;
    tetraAttestation: Hex;
    vault: string;
  };
  claimCalldata: {
    network: "ethereum-mainnet";
    chainId: number;
    contract: string;
    function: "claimStarkProof";
    calldata: Hex;
    valueWei: string;
    note: string;
  };
  preflight: AetherionClaimPreflight;
  crossRefs: {
    starkBridge: string;
    aetherionDeploy: string;
    tetraPow: string;
    zkClaimPipeline: string;
    starknetClaimEvidence: string;
  };
  commands: {
    deploy: string;
    validate: string;
    submitLive: string;
  };
  globalStandards: GlobalStandardsMetadata;
};

export const AETHERION_CLAIM_HONESTY =
  "137 ETH is SKYNT proof-ledger only — NOT spendable unless AetherionBridge is deployed, funded with real L1 ETH, and claimStarkProof preconditions pass.";

function asBytes32(hex: string): Hex {
  const h = hex.startsWith("0x") ? hex : `0x${hex}`;
  if (!isHex(h) || h.length !== 66) throw new Error(`invalid bytes32: ${hex.slice(0, 18)}…`);
  return h as Hex;
}

export async function resolveTetraAttestation(): Promise<Hex> {
  const tip = await fetchTetraTipHash();
  return tip ? computeTetraAttestationRoot(tip) : ZERO_ATTESTATION;
}

export function buildAetherionClaimCalldata(
  stark: StarkBridgeClaimInput,
  bridgeContract: string,
  tetraAttestation: Hex,
): AetherionClaimArtifact["claimCalldata"] {
  const calldata = encodeAetherionClaimCalldata({
    lockCommitment: asBytes32(stark.lock.commitment),
    nonce: BigInt(stark.vaa.nonce),
    stateSig: asBytes32(stark.stateSig),
    traceRoot: asBytes32(stark.starkProof.traceRoot),
    tetraAttestation,
  });

  return {
    network: "ethereum-mainnet",
    chainId: 1,
    contract: bridgeContract,
    function: "claimStarkProof",
    calldata,
    valueWei: CLAIM_TX_VALUE_WEI,
    note: "Aetherion claimStarkProof includes tetraAttestation — msg.value MUST be 0.",
  };
}

export function assessAetherionPreflight(input: AetherionClaimPreflight): {
  ready: boolean;
  blockers: string[];
} {
  const blockers = [...input.blockers];
  if (!input.signerPresent) blockers.push("No operator key — wallet or TREASURE_BRIDGE_PRIVATE_KEY required");
  if (input.signerPresent && !input.signerFunded) blockers.push("Operator underfunded for gas");
  if (!input.bridgeIsContract) {
    blockers.push("AetherionBridge not deployed — npm run bridge:aetherion:deploy");
  }
  if (input.bridgeBalanceEth < CANONICAL_BOOTY_ETH * 0.01) {
    blockers.push(
      `Bridge balance ${input.bridgeBalanceEth.toFixed(6)} ETH — 137 ETH is proof-ledger only until deposited`,
    );
  }
  if (!input.simulationOk) blockers.push("claimStarkProof simulation reverted or not run");
  return { ready: blockers.length === 0, blockers: [...new Set(blockers)] };
}

export async function buildAetherionClaimArtifact(input: {
  stark: StarkBridgeClaimInput;
  bridgeContract?: string;
  preflight: AetherionClaimPreflight;
  generatedAt?: string;
}): Promise<AetherionClaimArtifact> {
  const errors = validateStarkBridgeClaim(input.stark);
  const tetraAttestation = input.preflight.tetraAttestationRoot;
  const bridgeContract =
    input.bridgeContract && isAddress(input.bridgeContract)
      ? input.bridgeContract
      : input.preflight.bridgeAddress;

  const claimCalldata = buildAetherionClaimCalldata(input.stark, bridgeContract, tetraAttestation);
  const { ready, blockers } = assessAetherionPreflight({ ...input.preflight, blockers: [...input.preflight.blockers, ...errors.map((e) => `stark: ${e}`)] });

  let verdict: AetherionClaimArtifact["verdict"] = "FAIL_CLOSED";
  if (errors.length === 0) verdict = ready ? "SUBMIT_READY" : "VALIDATED_EVIDENCE";

  return {
    kind: "aetherion-claim-pipeline",
    version: "1.0.0",
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    verdict,
    honesty: AETHERION_CLAIM_HONESTY,
    spendable: ready && errors.length === 0,
    bridgeKind: "aetherion-bridge",
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    publicInputs: {
      stateSig: asBytes32(input.stark.stateSig),
      lockCommitment: asBytes32(input.stark.lock.commitment),
      traceRoot: asBytes32(input.stark.starkProof.traceRoot),
      nonce: input.stark.vaa.nonce,
      tetraAttestation,
      vault: input.stark.lock.l2Dest || TREASURE_VAULT,
    },
    claimCalldata,
    preflight: { ...input.preflight, blockers },
    crossRefs: {
      starkBridge: STARK_BRIDGE_CLAIM_PATH,
      aetherionDeploy: AETHERION_DEPLOY_ARTIFACT_PATH,
      tetraPow: "/treasure/tetra-pow.json",
      zkClaimPipeline: "/treasure/zk-claim-pipeline.json",
      starknetClaimEvidence: "/treasure/starknet-claim-evidence.json",
    },
    commands: {
      deploy: "npm run bridge:aetherion:deploy",
      validate: "npm run bridge:aetherion:deploy -- --dry-run",
      submitLive: "AETHERION_BRIDGE=1 ZK_CLAIM_LIVE=1 npm run zk:submit",
    },
    globalStandards: buildGlobalStandardsMetadata({ verifyingContract: bridgeContract }),
  };
}

/** ABI re-export for scripts that simulate claims. */
export { AETHERION_BRIDGE_ABI };
