import { describe, expect, it } from "vitest";
import {
  createInMemoryP2pChannel,
  createP2pMouthPair,
  erEprExperimentReport,
  erEprExperimentTraceLines,
  EXPERIMENT_COST_DISPLAY,
  EXPERIMENT_COST_USD,
  runErEprP2pExperiment,
  attemptTraversalWithoutLedger,
  wormholePayloadMessage,
} from "./erEprP2pExperiment";
import { merkabaFold } from "../sacredGeometry/merkabaUnfold";

describe("erEprP2pExperiment", () => {
  const seed = "vitest-er-epr-p2p";

  it("entangled mouths match ledger root from shared seed", () => {
    const pair = createP2pMouthPair(seed);
    expect(pair.entangled).toBe(true);
    expect(pair.mouthA.ledgerRoot).toBe(pair.mouthB.ledgerRoot);
    expect(pair.mouthA.ledgerRoot).toBe(pair.sharedLedgerRoot);
    expect(pair.mouthA.eprPairHash).toHaveLength(64);
    expect(pair.mouthA.pubkeyHex).toBe(pair.mouthB.pubkeyHex);
    expect(pair.mouthA.role).toBe("alice-fold");
    expect(pair.mouthB.role).toBe("bob-merkaba");
  });

  it("in-memory channel delivers messages to target peer", () => {
    const channel = createInMemoryP2pChannel();
    channel.post({
      from: "A",
      to: "B",
      foldDigestHex: "aa".repeat(32),
      foldLedger: {} as never,
      payloadHash: "bb".repeat(32),
      channelMessage: "test",
    });
    const drained = channel.drain("B");
    expect(drained).toHaveLength(1);
    expect(drained[0]!.from).toBe("A");
    expect(channel.drain("B")).toHaveLength(0);
  });

  it("payload traverses A→B through wormhole throat", () => {
    const evidence = runErEprP2pExperiment({ seed });
    expect(evidence.checklist.throatTraversalAtoB).toBe(true);
    expect(evidence.payloadScalarHex).toHaveLength(64);
    expect(evidence.transportMessages).toBe(2);
  });

  it("round-trip B→A verifies unity anchor C=1=x", () => {
    const evidence = runErEprP2pExperiment({ seed });
    expect(evidence.checklist.roundTripUnityAnchor).toBe(true);
    expect(evidence.unityAnchor.unityHolds).toBe(true);
    expect(evidence.unityAnchor.cIsUnity).toBe(true);
    expect(evidence.unityAnchor.xIsUnity).toBe(true);
  });

  it("fail-closed without ledger — entanglement required", () => {
    const pair = createP2pMouthPair(seed);
    const msg = wormholePayloadMessage({
      scalarHex: pair.mouthA.scalarHex,
      from: "A",
      to: "B",
      seed,
      eprPairHash: pair.mouthA.eprPairHash,
    });
    const fold = merkabaFold(msg, { mode: "bitcoin-isomorph" });
    const attempt = attemptTraversalWithoutLedger(fold.digestHex);
    expect(attempt.recovered).toBe(false);

    const evidence = runErEprP2pExperiment({ seed });
    expect(evidence.checklist.failClosedWithoutLedger).toBe(true);
  });

  it("full experiment solves with all checklist gates passed", () => {
    const evidence = runErEprP2pExperiment({ seed });
    expect(evidence.solved).toBe(true);
    expect(evidence.checklist.allPassed).toBe(true);
    expect(evidence.checklist.entangledLedgerRootMatch).toBe(true);
    expect(evidence.kind).toBe("er-epr-p2p-wormhole");
  });

  it("cost is $0 — local only", () => {
    const evidence = erEprExperimentReport(seed);
    expect(evidence.costUsd).toBe(0);
    expect(evidence.costDisplay).toBe(EXPERIMENT_COST_DISPLAY);
    expect(EXPERIMENT_COST_USD).toBe(0);
  });

  it("experiment is reproducible from seed", () => {
    const a = runErEprP2pExperiment({ seed: `${seed}:repro` });
    const b = runErEprP2pExperiment({ seed: `${seed}:repro` });
    expect(a.sharedLedgerRoot).toBe(b.sharedLedgerRoot);
    expect(a.payloadHash).toBe(b.payloadHash);
    expect(a.attestationRoot).toBe(b.attestationRoot);
    expect(a.solved).toBe(b.solved);
  });

  it("trace lines label honesty and report checklist", () => {
    const lines = erEprExperimentTraceLines(seed);
    const text = lines.join("\n");
    expect(text).toMatch(/\$0\.00/);
    expect(text).toMatch(/NOT real ER=EPR physics/i);
    expect(text).toMatch(/Entangled mouths share ledger root · PASS/);
    expect(text).toMatch(/Throat traversal A→B/);
    expect(text).toMatch(/Round-trip B→A/);
    expect(text).toMatch(/Fail-closed without ledger · PASS/);
    expect(text).toMatch(/SOLVED · yes/);
  });
});
