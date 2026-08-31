import { describe, expect, it } from "vitest";
import {
  FOUNDER_EMAIL,
  FOUNDER_OPERATOR,
  FOUNDER_VAULT,
  buildFounderBootstrapCard,
  founderAttestationRoot,
} from "./founderBootstrap";

describe("founderBootstrap", () => {
  it("binds founder attestation without leaking private data", () => {
    const root = founderAttestationRoot({
      founder: "Travis D Jones",
      founderEmail: FOUNDER_EMAIL,
      operatorAddress: FOUNDER_OPERATOR,
      vaultAddress: FOUNDER_VAULT,
    });
    expect(root).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("fail-closes with SEED_NEEDED when operator has 0 ETH", () => {
    const card = buildFounderBootstrapCard({
      operatorL1Wei: 0n,
      signerPresent: true,
      signerIsVault: false,
      treasureKeyPresent: false,
    });
    expect(card.verdict).toBe("SEED_NEEDED");
    expect(card.deposits[0].address).toBe(FOUNDER_OPERATOR);
    expect(card.honestSummary).toMatch(/0 ETH/);
    expect(card.attestation.founderEmail).toBe(FOUNDER_EMAIL);
    expect(card.afterSeedCommand).toContain("CHRONOLOAN_LIVE=1");
  });

  it("marks READY when operator has recommended seed", () => {
    const card = buildFounderBootstrapCard({
      operatorL1Wei: 10_000_000_000_000_000n,
      signerPresent: true,
      signerIsVault: false,
      treasureKeyPresent: false,
    });
    expect(card.verdict).toBe("READY");
    expect(card.operatorBalance.seedNeededEth).toBe(0);
  });
});
