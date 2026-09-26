import { describe, expect, it } from "vitest";
import {
  buildPirateSurprise,
  buildPirateSurprisePreimage,
  pirateSurpriseSeal,
  PIRATE_INSCRIPTION_WEI,
} from "./pirateSurprise";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";

describe("pirateSurprise", () => {
  it("seal is deterministic from binding", () => {
    const input = {
      canonicalBootyEth: CANONICAL_BOOTY_ETH,
      vault: TREASURE_VAULT,
      davyJonesProofHash: "b21bef142eb8f16437a00f795c9dd10f732f48bb40f52cb95f45ec8c6b094bab",
      jForwardEth: 137,
      jBackwardEth: 137,
      unitySeal: "0xb8de850dbc43a45f4487e4f18b4934c09ab03d078c50aa7acc6062a03b9f0f82" as const,
      conserved: true,
    };
    const a = pirateSurpriseSeal(input);
    const b = pirateSurpriseSeal(input);
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("preimage encodes booty conservation", () => {
    const p = buildPirateSurprisePreimage({
      canonicalBootyEth: 137.190325,
      vault: TREASURE_VAULT,
      davyJonesProofHash: "abc",
      jForwardEth: 137,
      jBackwardEth: 137,
      unitySeal: "0xabc" as `0x${string}`,
      conserved: true,
    });
    expect(p).toContain("booty=137.190325");
    expect(p).toContain("conserved=true");
    expect(p).toContain("jForward=137");
  });

  it("builds artifact from repo proofs", () => {
    const s = buildPirateSurprise();
    expect(s.kind).toBe("pirate-surprise");
    expect(s.seals.pirate).toMatch(/^0x/);
    expect(s.booty.proofLedgerOnly).toBe(true);
    expect(s.honesty.doesNotMint137Eth).toBe(true);
    expect(s.l1.inscriptionWei).toBe(PIRATE_INSCRIPTION_WEI.toString());
    expect(s.guardians.length).toBeGreaterThan(0);
  });
});
