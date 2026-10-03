import { describe, expect, it } from "vitest";
import {
  buildAetherionOsActivation,
  runChipsetLabs,
  runErEprLab,
  runUnityFieldLab,
  runWormholeLab,
  serializeAetherionOsActivation,
  AETHERION_OS_KIND,
} from "./activation";

describe("aetherionOS activation", () => {
  it("runUnityFieldLab activates at unity anchor", () => {
    const r = runUnityFieldLab();
    expect(r.activated).toBe(true);
    expect(r.attestation).toMatch(/^0x[0-9a-f]+$/);
  });

  it("runWormholeLab solves at phase origin", () => {
    const r = runWormholeLab("vitest-aetherion-os");
    expect(r.activated).toBe(true);
    expect(r.attestationRoot).toHaveLength(64);
  });

  it("runErEprLab recovers via wormhole ledger", () => {
    const r = runErEprLab("vitest-aetherion-os-epr");
    expect(r.activated).toBe(true);
    expect(r.eprPairHash).toHaveLength(64);
  });

  it("runChipsetLabs passes all ISA checks", () => {
    const r = runChipsetLabs();
    expect(r.passed).toBe(true);
    expect(r.checks.every((c) => c.ok)).toBe(true);
  });

  it("buildAetherionOsActivation is PARTIAL when labs ok but operator unfunded", () => {
    const report = buildAetherionOsActivation({ operatorWei: 0n, live: false });
    expect(report.kind).toBe(AETHERION_OS_KIND);
    expect(report.checklist.unityField).toBe(true);
    expect(report.checklist.wormhole).toBe(true);
    expect(report.checklist.erEpr).toBe(true);
    expect(report.checklist.chipsetLabs).toBe(true);
    expect(report.verdict).toBe("PARTIAL_ACTIVATED");
    expect(report.operator.funded).toBe(false);
    expect(report.blockers.some((b) => b.includes("0 ETH"))).toBe(true);
  });

  it("serializeAetherionOsActivation produces valid JSON", () => {
    const report = buildAetherionOsActivation();
    const json = serializeAetherionOsActivation(report);
    const parsed = JSON.parse(json);
    expect(parsed.kind).toBe(AETHERION_OS_KIND);
    expect(parsed.steps.length).toBeGreaterThan(5);
  });
});
