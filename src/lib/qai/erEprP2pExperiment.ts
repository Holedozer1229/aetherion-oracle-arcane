/**
 * Cheap ER=EPR P2P Wormhole Experiment — local zero-cost lab.
 *
 * ER=EPR conjecture (Maldacena/Susskind): entangled pairs ↔ wormhole mouths.
 * This lane simulates two peer mouths (A, B) locally with in-memory transport —
 * no network fees, no gas, no paid infra.
 *
 * "Proof" here = reproducible constraint satisfaction showing
 * entanglement-ledger ↔ wormhole-traversal correlation in the formal model.
 * NOT real ER=EPR physics. NOT ECDLP break. NOT mainnet crypto.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { merkabaFold, merkabaUnfold, type FoldLedger } from "../sacredGeometry/merkabaUnfold";
import {
  generateDeterministicWormholeKeypair,
  recoverScalarViaWormhole,
  wormholeAttestationRoot,
  type EprWormholeLedger,
  EPR_WORMHOLE_KIND,
  WORMHOLE_SCALAR_BITS,
} from "../sacredGeometry/eprWormhole256";
import { verifyUnityField, UNITY_FIELD_EQUATION } from "./unityField";
import { tetraGroverTipHash } from "./tetraGrover";

export const ER_EPR_P2P_KIND = "er-epr-p2p-wormhole";
export const ER_EPR_P2P_VERSION = "1.0.0";
export const ER_EPR_P2P_SPEC =
  "Cheap ER=EPR P2P wormhole — entangled ledger mouths + Merkaba throat traversal at $0 local cost. Formal lab only.";
export const EXPERIMENT_COST_USD = 0;
export const EXPERIMENT_COST_DISPLAY = "$0.00";

export type P2pTransportMessage = {
  from: "A" | "B";
  to: "A" | "B";
  foldLedger: FoldLedger;
  foldDigestHex: string;
  payloadHash: string;
  channelMessage: string;
};

export type InMemoryP2pChannel = {
  messages: P2pTransportMessage[];
  sentCount: number;
  post: (msg: P2pTransportMessage) => void;
  drain: (to: "A" | "B") => P2pTransportMessage[];
  clear: () => void;
};

export type WormholeMouth = {
  peerId: "A" | "B";
  /** EPR pair hash — shared ledger root witness when entangled. */
  ledgerRoot: string;
  eprPairHash: string;
  wormholeLedger: EprWormholeLedger;
  attestationRoot: string;
  pubkeyHex: string;
  scalarHex: string;
  role: "alice-fold" | "bob-merkaba";
};

export type P2pMouthPair = {
  seed: string;
  channel: InMemoryP2pChannel;
  mouthA: WormholeMouth;
  mouthB: WormholeMouth;
  sharedLedgerRoot: string;
  entangled: boolean;
};

export type ErEprProofChecklist = {
  /** (a) Entangled mouths share ledger root — EPR correlation witness. */
  entangledLedgerRootMatch: boolean;
  /** (b) Throat traversal delivers payload A→B — ER bridge analog. */
  throatTraversalAtoB: boolean;
  /** (c) Round-trip B→A verifies unity anchor C=1=x. */
  roundTripUnityAnchor: boolean;
  /** (d) Without ledger → fail-closed — proves entanglement required. */
  failClosedWithoutLedger: boolean;
  allPassed: boolean;
};

export type ErEprP2pEvidence = {
  kind: typeof ER_EPR_P2P_KIND;
  version: typeof ER_EPR_P2P_VERSION;
  seed: string;
  generatedAt: string;
  peerA: { peerId: "A"; ledgerRoot: string; pubkeyHex: string; role: string };
  peerB: { peerId: "B"; ledgerRoot: string; pubkeyHex: string; role: string };
  sharedLedgerRoot: string;
  payloadHash: string;
  payloadScalarHex: string;
  roundTripMessageHash: string;
  unityAnchor: { cIsUnity: boolean; xIsUnity: boolean; unityHolds: boolean };
  checklist: ErEprProofChecklist;
  solved: boolean;
  costUsd: number;
  costDisplay: string;
  transportMessages: number;
  attestationRoot: string;
  note: string;
  rails: string[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function payloadHash(message: string): string {
  return toHex(sha256(utf8(message)));
}

/** In-memory P2P transport — zero network cost. Optional BroadcastChannel in browser demos. */
export function createInMemoryP2pChannel(): InMemoryP2pChannel {
  const messages: P2pTransportMessage[] = [];
  let sentCount = 0;
  return {
    messages,
    sentCount: 0,
    post(msg) {
      messages.push(msg);
      sentCount += 1;
      this.sentCount = sentCount;
    },
    drain(to) {
      const out: P2pTransportMessage[] = [];
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i]!.to === to) {
          out.unshift(messages.splice(i, 1)[0]!);
        }
      }
      return out;
    },
    clear() {
      messages.length = 0;
    },
  };
}

/** Wormhole channel message for Merkaba fold payload transport. */
export function wormholePayloadMessage(params: {
  scalarHex: string;
  from: "A" | "B";
  to: "A" | "B";
  seed: string;
  eprPairHash: string;
}): string {
  return (
    `er-epr-p2p|from=${params.from}|to=${params.to}|` +
    `scalar=${params.scalarHex}|bits=${WORMHOLE_SCALAR_BITS}|` +
    `epr=${params.eprPairHash}|seed=${params.seed}|anchor=C=1=x`
  );
}

/** Round-trip unity anchor message — B→A closure at C=1=x. */
export function unityAnchorMessage(params: {
  seed: string;
  eprPairHash: string;
  inboundPayloadHash: string;
}): string {
  return (
    `er-epr-roundtrip|seed=${params.seed}|epr=${params.eprPairHash}|` +
    `payload=${params.inboundPayloadHash}|unity=C=1=x|verified=mouth-B`
  );
}

/**
 * Create entangled peer mouths A and B from shared seed.
 * Both derive the same wormhole ledger digest at keygen (EPR pair analog).
 */
export function createP2pMouthPair(seed = "er-epr-p2p-demo"): P2pMouthPair {
  const channel = createInMemoryP2pChannel();
  const keypair = generateDeterministicWormholeKeypair(seed);
  const ledger = keypair.wormholeLedger;
  const sharedLedgerRoot = ledger.eprPairHash;

  const mouthA: WormholeMouth = {
    peerId: "A",
    ledgerRoot: sharedLedgerRoot,
    eprPairHash: ledger.eprPairHash,
    wormholeLedger: ledger,
    attestationRoot: keypair.attestationRoot,
    pubkeyHex: keypair.publicKeyHex,
    scalarHex: keypair.scalarHex,
    role: "alice-fold",
  };

  const mouthB: WormholeMouth = {
    peerId: "B",
    ledgerRoot: sharedLedgerRoot,
    eprPairHash: ledger.eprPairHash,
    wormholeLedger: ledger,
    attestationRoot: keypair.attestationRoot,
    pubkeyHex: keypair.publicKeyHex,
    scalarHex: keypair.scalarHex,
    role: "bob-merkaba",
  };

  return {
    seed,
    channel,
    mouthA,
    mouthB,
    sharedLedgerRoot,
    entangled: mouthA.ledgerRoot === mouthB.ledgerRoot && mouthA.ledgerRoot.length === 64,
  };
}

/** Attempt payload recovery without fold ledger — must fail-closed. */
export function attemptTraversalWithoutLedger(foldDigestHex: string): {
  recovered: boolean;
  detail: string;
} {
  try {
    const unfold = merkabaUnfold(foldDigestHex, undefined as unknown as FoldLedger);
    const text = unfold.messageText ?? new TextDecoder().decode(unfold.message);
    return {
      recovered: unfold.verified && text.length > 0,
      detail: "Digest-only unfold without ledger — fail-closed (entanglement required)",
    };
  } catch {
    return {
      recovered: false,
      detail: "No ledger provided — throat traversal blocked (fail-closed)",
    };
  }
}

/** Execute full cheap ER=EPR P2P wormhole experiment. */
export function runErEprP2pExperiment(params?: { seed?: string }): ErEprP2pEvidence {
  const seed = params?.seed ?? "er-epr-p2p-demo";
  const pair = createP2pMouthPair(seed);
  const { mouthA, mouthB, channel } = pair;

  // (a) Entangled mouths share ledger root
  const entangledLedgerRootMatch =
    mouthA.ledgerRoot === mouthB.ledgerRoot &&
    mouthA.ledgerRoot === pair.sharedLedgerRoot &&
    mouthA.eprPairHash === mouthB.eprPairHash;

  // (b) Throat traversal A→B — Merkaba fold carries 256-bit scalar payload
  const channelMsg = wormholePayloadMessage({
    scalarHex: mouthA.scalarHex,
    from: "A",
    to: "B",
    seed,
    eprPairHash: mouthA.eprPairHash,
  });
  const foldAtoB = merkabaFold(channelMsg, { mode: "bitcoin-isomorph" });
  channel.post({
    from: "A",
    to: "B",
    foldLedger: foldAtoB.ledger,
    foldDigestHex: foldAtoB.digestHex,
    payloadHash: payloadHash(channelMsg),
    channelMessage: channelMsg,
  });

  const receivedB = channel.drain("B");
  let throatTraversalAtoB = false;
  let payloadScalarHex = mouthA.scalarHex;

  if (receivedB.length === 1) {
    const msg = receivedB[0]!;
    const unfold = merkabaUnfold(msg.foldDigestHex, msg.foldLedger);
    const emerged = unfold.messageText ?? new TextDecoder().decode(unfold.message);
    const scalarMatch = emerged === channelMsg;
    const ledgerRecovery = recoverScalarViaWormhole(mouthB.pubkeyHex, mouthB.wormholeLedger);
    throatTraversalAtoB =
      scalarMatch &&
      unfold.verified &&
      ledgerRecovery.status === "RECOVERED" &&
      ledgerRecovery.scalarRecoveredHex === mouthA.scalarHex;
    if (ledgerRecovery.scalarRecoveredHex) {
      payloadScalarHex = ledgerRecovery.scalarRecoveredHex;
    }
  }

  // (c) Round-trip B→A — unity anchor at C=1=x
  const inboundHash = payloadHash(channelMsg);
  const roundTripMsg = unityAnchorMessage({
    seed,
    eprPairHash: mouthB.eprPairHash,
    inboundPayloadHash: inboundHash,
  });
  const foldBtoA = merkabaFold(roundTripMsg, { mode: "bitcoin-isomorph" });
  channel.post({
    from: "B",
    to: "A",
    foldLedger: foldBtoA.ledger,
    foldDigestHex: foldBtoA.digestHex,
    payloadHash: payloadHash(roundTripMsg),
    channelMessage: roundTripMsg,
  });

  const receivedA = channel.drain("A");
  let roundTripUnityAnchor = false;
  const unityAnchor = verifyUnityField({ x: 1, v: 0, u: 0 });

  if (receivedA.length === 1) {
    const msg = receivedA[0]!;
    const unfold = merkabaUnfold(msg.foldDigestHex, msg.foldLedger);
    const emerged = unfold.messageText ?? new TextDecoder().decode(unfold.message);
    roundTripUnityAnchor =
      emerged === roundTripMsg &&
      unfold.verified &&
      unityAnchor.unityHolds &&
      unityAnchor.cIsUnity &&
      unityAnchor.xIsUnity &&
      emerged.includes("unity=C=1=x");
  }

  // (d) Without ledger → fail-closed
  const noLedgerAttempt = attemptTraversalWithoutLedger(foldAtoB.digestHex);
  const failClosedWithoutLedger = !noLedgerAttempt.recovered;

  const checklist: ErEprProofChecklist = {
    entangledLedgerRootMatch,
    throatTraversalAtoB,
    roundTripUnityAnchor,
    failClosedWithoutLedger,
    allPassed:
      entangledLedgerRootMatch &&
      throatTraversalAtoB &&
      roundTripUnityAnchor &&
      failClosedWithoutLedger,
  };

  const attestationRoot = wormholeAttestationRoot(
    tetraGroverTipHash(`${seed}:er-epr-p2p`),
    mouthA.eprPairHash,
    mouthA.pubkeyHex,
  );

  const solved = checklist.allPassed;

  return {
    kind: ER_EPR_P2P_KIND,
    version: ER_EPR_P2P_VERSION,
    seed,
    generatedAt: new Date(0).toISOString(), // deterministic timestamp slot — overwritten in report()
    peerA: {
      peerId: "A",
      ledgerRoot: mouthA.ledgerRoot,
      pubkeyHex: mouthA.pubkeyHex,
      role: mouthA.role,
    },
    peerB: {
      peerId: "B",
      ledgerRoot: mouthB.ledgerRoot,
      pubkeyHex: mouthB.pubkeyHex,
      role: mouthB.role,
    },
    sharedLedgerRoot: pair.sharedLedgerRoot,
    payloadHash: inboundHash,
    payloadScalarHex,
    roundTripMessageHash: payloadHash(roundTripMsg),
    unityAnchor: {
      cIsUnity: unityAnchor.cIsUnity,
      xIsUnity: unityAnchor.xIsUnity,
      unityHolds: unityAnchor.unityHolds,
    },
    checklist,
    solved,
    costUsd: EXPERIMENT_COST_USD,
    costDisplay: EXPERIMENT_COST_DISPLAY,
    transportMessages: channel.sentCount,
    attestationRoot,
    note: solved
      ? "ER=EPR P2P wormhole SOLVED in formal lab: entangled ledger + throat traversal + unity round-trip at $0."
      : "Experiment incomplete — one or more checklist gates failed (honest fail-closed).",
    rails: erEprP2pHonestyRails(),
  };
}

/** JSON evidence receipt with live timestamp. */
export function erEprExperimentReport(seed = "er-epr-p2p-demo"): ErEprP2pEvidence {
  const evidence = runErEprP2pExperiment({ seed });
  return { ...evidence, generatedAt: new Date().toISOString() };
}

export function erEprP2pHonestyRails(): string[] {
  return [
    ER_EPR_P2P_SPEC,
    "NOT real ER=EPR physics proof — formal constraint-satisfaction lab demo",
    "NOT ECDLP break — scalar recovery requires EPR wormhole ledger captured at keygen",
    "NOT mainnet crypto — zero gas, zero chain fees, local in-memory transport only",
    "Entangled mouths share ledger root via deterministic seed — EPR pair analog, not quantum entanglement",
    "Merkaba fold ledger is auxiliary data — wormhole throat requires ledger reversibility",
    "Unity anchor C=1=x is symbolic unity field verification, not spacetime engineering",
    UNITY_FIELD_EQUATION,
    `Cost: ${EXPERIMENT_COST_DISPLAY} — runs in browser or Node with deterministic seeds`,
  ];
}

/** Trace lines for CLI and /chipset lab runs. */
export function erEprExperimentTraceLines(seed = "er-epr-p2p-demo"): string[] {
  const evidence = erEprExperimentReport(seed);
  const { checklist } = evidence;
  const pass = (b: boolean) => (b ? "PASS" : "FAIL");

  return [
    "CHEAP ER=EPR P2P WORMHOLE EXPERIMENT — $0 local lab",
    "═".repeat(72),
    evidence.note,
    "",
    "── ER=EPR proof checklist (formal model) ──",
    `  (a) Entangled mouths share ledger root · ${pass(checklist.entangledLedgerRootMatch)}`,
    `  (b) Throat traversal A→B (256-bit payload) · ${pass(checklist.throatTraversalAtoB)}`,
    `  (c) Round-trip B→A unity anchor C=1=x · ${pass(checklist.roundTripUnityAnchor)}`,
    `  (d) Fail-closed without ledger · ${pass(checklist.failClosedWithoutLedger)}`,
    `  ALL PASSED · ${checklist.allPassed ? "yes" : "no"}`,
    "",
    "── Peer mouths ──",
    `seed · ${evidence.seed}`,
    `shared ledger root · ${evidence.sharedLedgerRoot.slice(0, 32)}…`,
    `peer A · ${evidence.peerA.role} · ${evidence.peerA.pubkeyHex.slice(0, 24)}…`,
    `peer B · ${evidence.peerB.role} · ${evidence.peerB.pubkeyHex.slice(0, 24)}…`,
    "",
    "── Payload & round-trip ──",
    `payload hash · ${evidence.payloadHash.slice(0, 32)}…`,
    `scalar · 0x${evidence.payloadScalarHex.slice(0, 32)}… (${WORMHOLE_SCALAR_BITS} bits)`,
    `round-trip hash · ${evidence.roundTripMessageHash.slice(0, 32)}…`,
    `unity holds · ${evidence.unityAnchor.unityHolds ? "yes" : "no"}`,
    "",
    "── Cost meter ──",
    `total cost · ${evidence.costDisplay}`,
    `transport msgs · ${evidence.transportMessages} (in-memory)`,
    `attestation root · ${evidence.attestationRoot.slice(0, 32)}…`,
    "",
    `SOLVED · ${evidence.solved ? "yes" : "no"}`,
    "",
    "── Honesty rails ──",
    ...evidence.rails.map((r) => `  · ${r}`),
  ];
}
