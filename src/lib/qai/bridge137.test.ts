import { describe, it, expect } from "vitest";
import { buildBridge137Artifact, bridge137AttestationHash } from "./bridge137";

describe("bridge137", () => {
  it("builds weth rail with blockers when ledger only", () => {
    const a = buildBridge137Artifact({ as: "weth", excalHasCode: true });
    expect(a.amountEth).toBe(137.190325);
    expect(a.broadcast).toBe("FAIL_CLOSED");
    expect(a.blockers.some((b) => b.includes("proof-ledger"))).toBe(true);
  });

  it("stable attestation hash", () => {
    const h = bridge137AttestationHash("proof", "0xc5a47c9adab637d1caa791cce193079d22c8cb20");
    expect(h).toMatch(/^0x[0-9a-f]{64}$/i);
    expect(h).toBe(bridge137AttestationHash("proof", "0xc5a47c9adab637d1caa791cce193079d22c8cb20"));
  });
});
