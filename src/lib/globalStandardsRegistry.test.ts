import { describe, expect, it } from "vitest";
import {
  GLOBAL_STANDARDS,
  activeStandards,
  buildGlobalStandardsAudit,
  buildGlobalStandardsMetadata,
  computeStandardsDigest,
  LEGAL_ENTITY,
  speculativeStandardsPreflight,
  standardsForSurface,
} from "./globalStandardsRegistry";

describe("globalStandardsRegistry", () => {
  it("catalogs EIPs, BIPs, and EIN", () => {
    const eips = GLOBAL_STANDARDS.filter((s) => s.kind === "EIP");
    const bips = GLOBAL_STANDARDS.filter((s) => s.kind === "BIP");
    const ein = GLOBAL_STANDARDS.filter((s) => s.kind === "EIN");
    expect(eips.length).toBeGreaterThanOrEqual(8);
    expect(bips.length).toBeGreaterThanOrEqual(5);
    expect(ein.length).toBe(1);
    expect(ein[0]?.id).toBe("EIN-legal");
  });

  it("includes critical bridge standards as active", () => {
    const ids = activeStandards().map((s) => s.id);
    expect(ids).toContain("EIP-155");
    expect(ids).toContain("EIP-7949");
    expect(ids).toContain("EIP-1014");
    expect(ids).toContain("BIP-322");
  });

  it("computes deterministic standards digest", () => {
    const d1 = computeStandardsDigest("test");
    const d2 = computeStandardsDigest("test");
    expect(d1).toBe(d2);
    expect(d1).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("filters standards by surface", () => {
    const bridge = standardsForSurface("bridge");
    expect(bridge.some((s) => s.id === "EIP-1014")).toBe(true);
    const deploy = standardsForSurface("deploy");
    expect(deploy.some((s) => s.id === "EIP-155")).toBe(true);
  });

  it("builds metadata with legal entity attestation", () => {
    const meta = buildGlobalStandardsMetadata({ verifyingContract: "0x5C491065CC59f9103C08208f820Fc29766c35C59" });
    expect(meta.kind).toBe("global-standards-metadata");
    expect(meta.typedDataDomain.chainId).toBe(1);
    expect(meta.ein.founder).toBe(LEGAL_ENTITY.founder);
    expect(meta.ein.einStatus).toBe("pending");
  });

  it("audit fail-closed when operator absent and unfunded", () => {
    const audit = buildGlobalStandardsAudit({
      bridgeDeployed: false,
      operatorKeyPresent: false,
      operatorFunded: false,
    });
    expect(audit.verdict).toBe("FAIL_CLOSED");
    expect(audit.blockers.some((b) => b.includes("TREASURE_BRIDGE_PRIVATE_KEY"))).toBe(true);
    expect(audit.blockers.some((b) => b.includes("137 ETH"))).toBe(true);
  });

  it("speculative preflight includes BIP-340", () => {
    const pre = speculativeStandardsPreflight();
    expect(pre.activeStandards).toContain("BIP-340");
    expect(pre.ok).toBe(true);
  });
});
