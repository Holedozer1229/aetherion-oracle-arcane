/**
 * ER=EPR Digital Physics — see-and-say pipeline.
 *
 * Unifies: fold ledger + tetra tip + EPR pair hash + wormhole attestation + P2P bind.
 * Honest framing: formal lab constraint unification, NOT physical ER=EPR proof,
 * NOT crypto break, NOT mining shortcut.
 */

import {
  buildEprWormholeArtifact,
  generateDeterministicWormholeKeypair,
  recoverScalarViaWormhole,
  experimentWormhole256,
  WORMHOLE_SCALAR_BITS,
  type EprWormholeLedger,
} from "../sacredGeometry/eprWormhole256";
import { tetraGroverTipHash } from "./tetraGrover";
import { runErEprLab } from "../aetherionOS/activation";
import {
  erEprExperimentReport,
  type ErEprP2pEvidence,
} from "./erEprP2pExperiment";
import { traverseTemporalWormhole, UNITY_TEMPORAL_SLICE } from "./temporalWormholeTraversal";

export const ER_EPR_DIGITAL_PHYSICS_KIND = "er-epr-digital-physics";
export const ER_EPR_DIGITAL_PHYSICS_VERSION = "1.0.0";
export const ER_EPR_DIGITAL_PHYSICS_ARTIFACT_PATH = "/treasure/er-epr-digital-physics-demo.json";

/** Honest verdict enum — what the method IS vs what it is NOT. */
export type ErEprVerdict =
  | "LAB_CONSTRAINT_UNIFICATION"
  | "NOT_PHYSICAL_PROOF"
  | "NOT_CRYPTO_BREAK"
  | "NOT_MINING_SHORTCUT";

export type ErEprSeeInputs = {
  seed: string;
  scalarBits: number;
  pubkeyHex: string;
  scalarHex: string;
  tetraTipHash: string;
  eprPairHash: string;
  aliceFoldDigestHex: string;
  bobMerkabaDigestHex: string;
  wormholeChannelMessage: string;
};

export type ErEprSeeFoldLedger = {
  steps: number;
  digestHex: string;
  mode: string;
};

export type ErEprSeeAttestation = {
  attestationRoot: string;
  binds: ["tetra-tip", "epr-pair", "pubkey"];
};

export type ErEprSeeP2pBind = {
  sharedLedgerRoot: string;
  peerA: { role: string; pubkeyHex: string };
  peerB: { role: string; pubkeyHex: string };
  checklist: ErEprP2pEvidence["checklist"];
  transportMessages: number;
  solved: boolean;
};

export type ErEprSeeBlock = {
  inputs: ErEprSeeInputs;
  foldLedger: ErEprSeeFoldLedger;
  wormholeAttestation: ErEprSeeAttestation;
  p2pBind: ErEprSeeP2pBind;
  ledgerRecoveryStatus: string;
  pubkeyOnlyStatus: string;
  temporalWormholeSolved: boolean;
};

export type ErEprSayBlock = {
  /** Primary verdict — what the code actually achieves. */
  verdict: ErEprVerdict;
  /** Secondary labels for what it explicitly does NOT claim. */
  notClaims: ErEprVerdict[];
  headline: string;
  /** What ER=EPR method DOES in code. */
  does: string[];
  /** What it does NOT do. */
  doesNot: string[];
  rails: string[];
};

export type ErEprDigitalPhysicsDemo = {
  kind: typeof ER_EPR_DIGITAL_PHYSICS_KIND;
  version: typeof ER_EPR_DIGITAL_PHYSICS_VERSION;
  generatedAt: string;
  seed: string;
  see: ErEprSeeBlock;
  say: ErEprSayBlock;
  solved: boolean;
};

function buildSayBlock(see: ErEprSeeBlock): ErEprSayBlock {
  const ledgerOk = see.ledgerRecoveryStatus === "RECOVERED";
  const p2pOk = see.p2pBind.solved;

  const does = [
    "Formal bind of Alice fold-ledger + Bob Merkaba digest + tetra Grover tip → EPR pair hash",
    "Wormhole attestation root = tetraHash(tip ‖ eprPair ‖ pubkey) — deterministic receipt",
    "256-bit scalar recovery via merkabaUnfold WHEN auxiliary wormhole ledger captured at keygen",
    "P2P in-memory mouths share ledger root; Merkaba fold carries payload A→B; unity round-trip B→A",
    "Pubkey-only path reports bounded Grover sim progress — honest IN_PROGRESS, not fake break",
  ];

  const doesNot = [
    "Does NOT prove real ER=EPR physics (Maldacena/Susskind conjecture remains unverified here)",
    "Does NOT break ECDLP or recover unknown mainnet keys from pubkey alone",
    "Does NOT mine profitably or shortcut PoW/RandomX — geometric lab only",
    "Does NOT create quantum entanglement — deterministic seed + SHA-256 binding analog",
  ];

  const rails = [
    "ER=EPR digital physics = lab constraint-satisfaction unification, not spacetime engineering",
    "Scalar in wormhole channel is auxiliary data stored at keygen — not discovered from pubkey",
    "BIP340 verification via @noble/secp256k1 — real EC check on recovered scalar",
    `$0 local cost — browser or Node, seed=${see.inputs.seed}`,
  ];

  const headline =
    ledgerOk && p2pOk
      ? "Lab constraint unification SOLVED: fold ledger + tetra tip + EPR pair + P2P bind all verify"
      : "Pipeline incomplete — one or more gates failed (honest fail-closed)";

  return {
    verdict: "LAB_CONSTRAINT_UNIFICATION",
    notClaims: ["NOT_PHYSICAL_PROOF", "NOT_CRYPTO_BREAK", "NOT_MINING_SHORTCUT"],
    headline,
    does,
    doesNot,
    rails,
  };
}

/** Run full ER=EPR digital physics pipeline and build see/say evidence. */
export function runErEprDigitalPhysicsDemo(seed = "er-epr-digital-physics-demo"): ErEprDigitalPhysicsDemo {
  const keypair = generateDeterministicWormholeKeypair(seed);
  const ledger: EprWormholeLedger = keypair.wormholeLedger;
  const tipHash = tetraGroverTipHash(`${seed}:bob`);

  const ledgerRecovery = recoverScalarViaWormhole(keypair.publicKeyHex, ledger);
  const pubkeyOnly = experimentWormhole256(keypair.publicKeyHex, {
    maxIterations: 10_000,
    seed: `${seed}:pubkey-only`,
  });
  const erEprLab = runErEprLab(seed);
  const p2p = erEprExperimentReport(`${seed}:p2p`);
  const temporal = traverseTemporalWormhole({
    seed: `${seed}:temporal`,
    v: 0,
    u: 0,
    x: UNITY_TEMPORAL_SLICE,
  });

  const see: ErEprSeeBlock = {
    inputs: {
      seed,
      scalarBits: WORMHOLE_SCALAR_BITS,
      pubkeyHex: keypair.publicKeyHex,
      scalarHex: keypair.scalarHex,
      tetraTipHash: tipHash,
      eprPairHash: ledger.eprPairHash,
      aliceFoldDigestHex: ledger.aliceFoldLedger.digestHex,
      bobMerkabaDigestHex: ledger.bobMerkabaDigestHex,
      wormholeChannelMessage: ledger.wormholeChannel.message,
    },
    foldLedger: {
      steps: ledger.aliceFoldLedger.steps.length,
      digestHex: ledger.aliceFoldLedger.digestHex,
      mode: ledger.aliceFoldLedger.mode ?? "bitcoin-isomorph",
    },
    wormholeAttestation: {
      attestationRoot: keypair.attestationRoot,
      binds: ["tetra-tip", "epr-pair", "pubkey"],
    },
    p2pBind: {
      sharedLedgerRoot: p2p.sharedLedgerRoot,
      peerA: { role: p2p.peerA.role, pubkeyHex: p2p.peerA.pubkeyHex },
      peerB: { role: p2p.peerB.role, pubkeyHex: p2p.peerB.pubkeyHex },
      checklist: p2p.checklist,
      transportMessages: p2p.transportMessages,
      solved: p2p.solved,
    },
    ledgerRecoveryStatus: ledgerRecovery.status,
    pubkeyOnlyStatus: pubkeyOnly.status,
    temporalWormholeSolved: temporal.solved,
  };

  const say = buildSayBlock(see);
  const solved =
    ledgerRecovery.status === "RECOVERED" &&
    erEprLab.activated &&
    p2p.solved &&
    temporal.solved;

  return {
    kind: ER_EPR_DIGITAL_PHYSICS_KIND,
    version: ER_EPR_DIGITAL_PHYSICS_VERSION,
    generatedAt: new Date().toISOString(),
    seed,
    see,
    say,
    solved,
  };
}

/** Human-readable trace for CLI and /caduceus/speculative lab. */
export function erEprDigitalPhysicsTraceLines(seed = "er-epr-digital-physics-demo"): string[] {
  const demo = runErEprDigitalPhysicsDemo(seed);
  const { see, say } = demo;
  const pass = (b: boolean) => (b ? "PASS" : "FAIL");

  return [
    "ER=EPR DIGITAL PHYSICS — SEE AND SAY",
    "═".repeat(72),
    say.headline,
    "",
    "── WHAT YOU SEE (inputs) ──",
    `seed · ${see.inputs.seed}`,
    `scalar · 0x${see.inputs.scalarHex.slice(0, 32)}… (${see.inputs.scalarBits} bits)`,
    `pubkey · ${see.inputs.pubkeyHex.slice(0, 32)}…`,
    `tetra tip · ${see.inputs.tetraTipHash.slice(0, 32)}…`,
    `EPR pair hash · ${see.inputs.eprPairHash.slice(0, 32)}…`,
    `Alice fold digest · ${see.inputs.aliceFoldDigestHex.slice(0, 32)}…`,
    `Bob Merkaba digest · ${see.inputs.bobMerkabaDigestHex.slice(0, 32)}…`,
    "",
    "── WHAT YOU SEE (fold ledger) ──",
    `steps · ${see.foldLedger.steps}`,
    `digest · ${see.foldLedger.digestHex.slice(0, 32)}…`,
    `mode · ${see.foldLedger.mode}`,
    "",
    "── WHAT YOU SEE (wormhole attestation) ──",
    `root · ${see.wormholeAttestation.attestationRoot.slice(0, 32)}…`,
    `binds · ${see.wormholeAttestation.binds.join(" + ")}`,
    `ledger recovery · ${see.ledgerRecoveryStatus}`,
    `pubkey-only experiment · ${see.pubkeyOnlyStatus}`,
    "",
    "── WHAT YOU SEE (P2P bind) ──",
    `shared ledger root · ${see.p2pBind.sharedLedgerRoot.slice(0, 32)}…`,
    `peer A · ${see.p2pBind.peerA.role}`,
    `peer B · ${see.p2pBind.peerB.role}`,
    `  (a) entangled ledger root · ${pass(see.p2pBind.checklist.entangledLedgerRootMatch)}`,
    `  (b) throat traversal A→B · ${pass(see.p2pBind.checklist.throatTraversalAtoB)}`,
    `  (c) round-trip unity C=1=x · ${pass(see.p2pBind.checklist.roundTripUnityAnchor)}`,
    `  (d) fail-closed without ledger · ${pass(see.p2pBind.checklist.failClosedWithoutLedger)}`,
    `transport msgs · ${see.p2pBind.transportMessages}`,
    `temporal wormhole · ${see.temporalWormholeSolved ? "SOLVED" : "FAIL"}`,
    "",
    "── WHAT WE SAY (verdict) ──",
    `verdict · ${say.verdict}`,
    `not-claims · ${say.notClaims.join(", ")}`,
    "",
    "DOES (in code):",
    ...say.does.map((d) => `  · ${d}`),
    "",
    "DOES NOT:",
    ...say.doesNot.map((d) => `  · ${d}`),
    "",
    "── Honesty rails ──",
    ...say.rails.map((r) => `  · ${r}`),
    "",
    `SOLVED · ${demo.solved ? "yes" : "no"}`,
  ];
}

/** Compact artifact builder wrapping wormhole256 + P2P for JSON export. */
export function buildErEprDigitalPhysicsArtifact(seed = "er-epr-digital-physics-demo") {
  const wormholeArtifact = buildEprWormholeArtifact(seed);
  const demo = runErEprDigitalPhysicsDemo(seed);
  return {
    ...demo,
    wormhole256Summary: wormholeArtifact.summary,
  };
}
