import { describe, expect, it } from "vitest";
import {
  buildCommitmentPayload,
  DEFAULT_DELIBERATION_CLAUSES,
  hashArtifact,
  randomNonce,
  validateDeliberationMetrics,
} from "./proofOfDeliberation";

describe("proofOfDeliberation", () => {
  it("validates dwell, scroll, and clauses", () => {
    const bad = validateDeliberationMetrics({
      dwellMs: 1000,
      scrollDepthPct: 50,
      acknowledgedClauseIds: [],
    });
    expect(bad.ok).toBe(false);

    const ids = DEFAULT_DELIBERATION_CLAUSES.filter((c) => c.required).map((c) => c.id);
    const good = validateDeliberationMetrics({
      dwellMs: 10_000,
      scrollDepthPct: 90,
      acknowledgedClauseIds: ids,
    });
    expect(good.ok).toBe(true);
  });

  it("builds deterministic commitment payload", async () => {
    const artifactHash = await hashArtifact("test artifact");
    const nonce = randomNonce();
    const payload = buildCommitmentPayload({
      organization: "Acme",
      reviewerId: "alice@acme.com",
      artifactText: "test artifact",
      artifactHash,
      dwellMs: 9000,
      scrollDepthPct: 88,
      acknowledgedClauseIds: ["read_full", "understand_risk", "no_auto_approve", "org_policy"],
      nonce,
      issuedAtMs: 1_700_000_000_000,
    });
    expect(payload).toContain(artifactHash);
    expect(payload).toContain(nonce);
    expect(payload).toContain("acme");
  });
});
