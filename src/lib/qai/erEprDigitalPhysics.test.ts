import { describe, expect, it } from "vitest";
import {
  buildErEprDigitalPhysicsArtifact,
  erEprDigitalPhysicsTraceLines,
  ER_EPR_DIGITAL_PHYSICS_KIND,
  runErEprDigitalPhysicsDemo,
} from "./erEprDigitalPhysics";

describe("erEprDigitalPhysics", () => {
  const seed = "vitest-er-epr-digital-physics";

  it("runs full pipeline and solves with ledger + P2P + temporal", () => {
    const demo = runErEprDigitalPhysicsDemo(seed);
    expect(demo.kind).toBe(ER_EPR_DIGITAL_PHYSICS_KIND);
    expect(demo.see.ledgerRecoveryStatus).toBe("RECOVERED");
    expect(demo.see.pubkeyOnlyStatus).toBe("IN_PROGRESS");
    expect(demo.see.p2pBind.solved).toBe(true);
    expect(demo.see.temporalWormholeSolved).toBe(true);
    expect(demo.solved).toBe(true);
  });

  it("verdict is lab constraint unification, not physical proof", () => {
    const demo = runErEprDigitalPhysicsDemo(seed);
    expect(demo.say.verdict).toBe("LAB_CONSTRAINT_UNIFICATION");
    expect(demo.say.notClaims).toContain("NOT_PHYSICAL_PROOF");
    expect(demo.say.notClaims).toContain("NOT_CRYPTO_BREAK");
    expect(demo.say.notClaims).toContain("NOT_MINING_SHORTCUT");
    expect(demo.say.doesNot.some((d) => /NOT break ECDLP/i.test(d))).toBe(true);
    expect(demo.say.doesNot.some((d) => /NOT mine profitably/i.test(d))).toBe(true);
  });

  it("see block exposes fold ledger, attestation, and P2P bind", () => {
    const demo = runErEprDigitalPhysicsDemo(seed);
    expect(demo.see.foldLedger.steps).toBeGreaterThan(0);
    expect(demo.see.wormholeAttestation.attestationRoot).toHaveLength(64);
    expect(demo.see.inputs.eprPairHash).toHaveLength(64);
    expect(demo.see.p2pBind.checklist.allPassed).toBe(true);
  });

  it("trace lines include see and say sections", () => {
    const lines = erEprDigitalPhysicsTraceLines(seed);
    const text = lines.join("\n");
    expect(text).toMatch(/WHAT YOU SEE/);
    expect(text).toMatch(/WHAT WE SAY/);
    expect(text).toMatch(/verdict · LAB_CONSTRAINT_UNIFICATION/);
    expect(text).toMatch(/NOT_PHYSICAL_PROOF/);
    expect(text).toMatch(/SOLVED · yes/);
  });

  it("artifact is reproducible from seed", () => {
    const a = buildErEprDigitalPhysicsArtifact(`${seed}:repro`);
    const b = buildErEprDigitalPhysicsArtifact(`${seed}:repro`);
    expect(a.see.inputs.eprPairHash).toBe(b.see.inputs.eprPairHash);
    expect(a.see.p2pBind.sharedLedgerRoot).toBe(b.see.p2pBind.sharedLedgerRoot);
    expect(a.solved).toBe(b.solved);
  });
});
