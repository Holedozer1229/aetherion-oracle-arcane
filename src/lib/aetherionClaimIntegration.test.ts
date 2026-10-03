import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  assessAetherionPreflight,
  buildAetherionClaimArtifact,
  buildAetherionClaimCalldata,
} from "./qai/aetherionClaimIntegration";
import { computeTetraAttestationRoot } from "./aetherionBridge";
import type { StarkBridgeClaimInput } from "./zkStarknetClaim";

const ROOT = join(import.meta.dirname, "../..");
const STARK_PATH = join(ROOT, "public/treasure/stark-bridge-claim-1814332222_88b0.json");

function loadStark(): StarkBridgeClaimInput {
  return JSON.parse(readFileSync(STARK_PATH, "utf8")) as StarkBridgeClaimInput;
}

describe("aetherionClaimIntegration", () => {
  it("builds claim calldata from stark artifact", () => {
    const stark = loadStark();
    const tetra = computeTetraAttestationRoot(`0x${"aa".repeat(32)}` as `0x${string}`);
    const claim = buildAetherionClaimCalldata(stark, "0x1234567890123456789012345678901234567890", tetra);
    expect(claim.function).toBe("claimStarkProof");
    expect(claim.valueWei).toBe("0");
    expect(claim.calldata).toMatch(/^0x/);
  });

  it("flags blockers when bridge unfunded", async () => {
    const stark = loadStark();
    const tetra = computeTetraAttestationRoot(`0x${"bb".repeat(32)}` as `0x${string}`);
    const artifact = await buildAetherionClaimArtifact({
      stark,
      bridgeContract: "0x1234567890123456789012345678901234567890",
      preflight: {
        signerPresent: true,
        signerFunded: true,
        bridgeIsContract: true,
        bridgeAddress: "0x1234567890123456789012345678901234567890",
        bridgeBalanceEth: 0,
        tetraAttestationRoot: tetra,
        simulationOk: false,
        blockers: [],
      },
    });
    expect(artifact.spendable).toBe(false);
    expect(artifact.verdict).not.toBe("SUBMIT_READY");
    expect(artifact.preflight.blockers.length).toBeGreaterThan(0);
  });

  it("assessAetherionPreflight requires deployed contract", () => {
    const { ready, blockers } = assessAetherionPreflight({
      signerPresent: false,
      signerFunded: false,
      bridgeIsContract: false,
      bridgeAddress: TREASURE_VAULT,
      bridgeBalanceEth: 0,
      tetraAttestationRoot: `0x${"00".repeat(32)}` as `0x${string}`,
      simulationOk: false,
      blockers: [],
    });
    expect(ready).toBe(false);
    expect(blockers.some((b) => /deploy/i.test(b))).toBe(true);
  });
});

const TREASURE_VAULT = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";
