import { describe, it, expect } from "vitest";
import {
  buildWalletProfoundSurprise,
  SURPRISE_INSCRIPTION_WEI,
  surpriseInscriptionCalldata,
} from "./walletProfoundSurprise";
import { EXPORT_GAS_ISLAND } from "./revelHelixTreasure";

describe("walletProfoundSurprise", () => {
  it("binds export wallet with merkaba + retrocausal seal", () => {
    const s = buildWalletProfoundSurprise(EXPORT_GAS_ISLAND);
    expect(s.wallet).toBe(EXPORT_GAS_ISLAND.toLowerCase());
    expect(s.retrocausal.seal).toMatch(/^[0-9a-f]{64}$/);
    expect(s.merkaba.foldDigestHex).toMatch(/^[0-9a-f]{64}$/);
    expect(s.binding.inscriptionEth).toBe(0.00137);
  });

  it("uses 137 fine-structure wei echo", () => {
    expect(SURPRISE_INSCRIPTION_WEI).toBe(1370000000000000n);
  });

  it("builds calldata from artifact", () => {
    const s = buildWalletProfoundSurprise(EXPORT_GAS_ISLAND);
    const data = surpriseInscriptionCalldata(s as ReturnType<typeof buildWalletProfoundSurprise> & { l1: NonNullable<ReturnType<typeof buildWalletProfoundSurprise>["l1"]> });
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(10);
  });
});
