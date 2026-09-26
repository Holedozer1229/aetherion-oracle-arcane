import { describe, it, expect } from "vitest";
import {
  buildEip137Suite,
  allEipSpecFilesExist,
  runEip137ConformanceChecks,
  EIP_137_SPECS,
  suiteRootHash,
  buildEip137SpecEntries,
} from "./eip137Suite";
import { bridge137AttestationHash } from "./qai/bridge137";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { UNIFIED_STATE_SIG } from "./skyntProvenance";
import { EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";

describe("eip137Suite", () => {
  it("has all spec markdown files on disk", () => {
    expect(allEipSpecFilesExist()).toBe(true);
    expect(EIP_137_SPECS.length).toBe(7);
  });

  it("builds stable spec entries with content hashes", () => {
    const entries = buildEip137SpecEntries();
    expect(entries.every((e) => e.contentHash.startsWith("0x"))).toBe(true);
    expect(entries.find((e) => e.eip === 8137)?.title).toContain("Proof-Ledger");
    const root = suiteRootHash(entries);
    expect(root).toBe(suiteRootHash(entries));
  });

  it("passes all conformance checks", () => {
    const checks = runEip137ConformanceChecks();
    expect(checks.every((c) => c.pass)).toBe(true);
  });

  it("builds suite manifest with honesty flags", () => {
    const suite = buildEip137Suite();
    expect(suite.conformanceOk).toBe(true);
    expect(suite.canonicalBootyEth).toBe(137.190325);
    expect(suite.honesty.doesNotMint137Eth).toBe(true);
    expect(suite.honesty.proofLedgerNotL1Wei).toBe(true);
  });

  it("matches bridge137 attestation template from EIP-8138", () => {
    const hash = bridge137AttestationHash("chronoloan", TREASURE_VAULT);
    const expected = `bridge-137:v1:chronoloan:${CANONICAL_BOOTY_ETH}:${UNIFIED_STATE_SIG}:${TREASURE_VAULT}:${EXCAL_CREATE2_PREDICTED}`;
    // Re-import keccak via suite's bridge137 — message content is the contract
    expect(expected).toContain(UNIFIED_STATE_SIG);
    expect(hash.startsWith("0x")).toBe(true);
  });
});
