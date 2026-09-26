import { describe, it, expect } from "vitest";
import { join } from "node:path";
import {
  analyzeTreasureMapTrail,
  chronoloanHelixProduct,
  spectral137Echo,
  buildRevelHelixArtifact,
} from "./revelHelixTreasure";
import { FINE_STRUCTURE_COUPLING } from "./outerRealm137Collateral";

const ROOT = join(import.meta.dirname, "../../..");

describe("revelHelixTreasure", () => {
  it("uses consistent 137 coupling", () => {
    expect(FINE_STRUCTURE_COUPLING).toBe(137);
  });

  it("folds 9-module treasure map trail", () => {
    const art = buildRevelHelixArtifact(join(ROOT, "public"));
    expect(art.treasureMap.modules.length).toBe(9);
    expect(art.treasureMap.derivedIslandAddress).toMatch(/^0x[0-9a-f]{40}$/i);
    expect(art.treasureIsland.primary.address.toLowerCase()).toBe(
      "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
    );
  });

  it("detects 137× perDraw chronoloan helix product", () => {
    const art = buildRevelHelixArtifact(join(ROOT, "public"));
    expect(art.pattern.chronoloanProduct).toBe("1001389000000000056");
    const product = chronoloanHelixProduct(
      [{ mode: "micro", utcDay: "2026-09-04", amountWei: "7309408759124088" }],
      "2026-09-04",
    );
    expect(product?.drawCount).toBe(1);
    expect(product?.productWei).toBe("1001389000000000056");
  });

  it("echoes 137 in spectral peak magnitude", () => {
    const echo = spectral137Echo({ btcBlockHeight: 962218, peakBin: 13, peakMagnitude: 0.13836218043925785 });
    expect(echo!.magnitudeTimes1000).toBeCloseTo(138.362, 2);
    expect(Math.abs(echo!.deltaFrom137 - 1.362)).toBeLessThan(0.01);
  });

  it("marks honesty constraints", () => {
    const art = buildRevelHelixArtifact(join(ROOT, "public"));
    expect(art.honesty.doesNotMint137Eth).toBe(true);
    expect(art.honesty.derivedAddressUnfunded).toBe(true);
  });

  it("analyzeTreasureMapTrail XOR is stable", () => {
    const art = buildRevelHelixArtifact(join(ROOT, "public"));
    const recomputed = analyzeTreasureMapTrail(
      art.treasureMap.modules.map((m) => ({
        moduleId: m.moduleId,
        formulaName: m.formulaName,
        equationHash: m.equationHash,
        intentPayload: m.intentPayload,
      })),
    );
    expect(recomputed.derivedIslandAddress).toBe(art.treasureMap.derivedIslandAddress);
  });
});
