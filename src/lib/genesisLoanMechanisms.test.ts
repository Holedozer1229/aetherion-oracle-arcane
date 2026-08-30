import { describe, expect, it } from "vitest";
import { buildGenesisBip322Bundle, bip322BundleReady } from "./bip322GenesisAttest";
import { buildBip173GenesisCostume, encodeBip173P2wpkh, hash160FromCompressedPubkey } from "./bip173Bech32Costume";
import { composeGenesisLoan, summarizeGenesisLoan, ATTESTATION_CREDIT_CAP_EXCAL } from "./genesisLoanMechanisms";
import { BITCOIN_GENESIS_ADDRESS } from "./eip7949Excal";

describe("bip322GenesisAttest", () => {
  it("packages posted BIP-322 with EIP-2 low-s conformance", () => {
    const b = buildGenesisBip322Bundle("2026-08-30T00:00:00.000Z");
    expect(b.bip).toBe("BIP-322");
    expect(b.address).toBe(BITCOIN_GENESIS_ADDRESS);
    expect(b.eip2.bytes).toBe(65);
    expect(b.eip2.lowS).toBe(true);
    expect(b.eip2.conformant).toBe(true);
    expect(bip322BundleReady(b)).toBe(true);
    expect(b.honesty.neverSweepGenesis).toBe(true);
    expect(b.honesty.doesNotForgeSatoshiKey).toBe(true);
    expect(b.seal).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("bip173Bech32Costume", () => {
  it("encodes genesis pubkey hash160 as BIP-173 bc1q costume", () => {
    const c = buildBip173GenesisCostume("2026-08-30T00:00:00.000Z");
    expect(c.bip).toBe("BIP-173");
    expect(c.genesisHash160MatchesPosted).toBe(true);
    expect(c.reconstructedP2pkh).toBe(BITCOIN_GENESIS_ADDRESS);
    const genesisCostume = c.addresses.find((a) => a.role === "genesis-uncompressed-costume");
    expect(genesisCostume?.address.startsWith("bc1q")).toBe(true);
    expect(c.honesty.costumeNotUtxoControl).toBe(true);
    expect(c.honesty.excalNotBtc).toBe(true);
  });

  it("rejects non-20-byte hash160", () => {
    expect(() => encodeBip173P2wpkh(new Uint8Array(19))).toThrow(/20-byte/);
  });

  it("hash160FromCompressedPubkey is stable", () => {
    const a = hash160FromCompressedPubkey();
    const b = hash160FromCompressedPubkey();
    expect(a).toEqual(b);
    expect(a.length).toBe(20);
  });
});

describe("genesisLoanMechanisms", () => {
  it("opens two mechanisms sealed by BIP-322 + BIP-173", () => {
    const s = composeGenesisLoan({ updatedAt: "2026-08-30T00:00:00.000Z" });
    expect(s.kind).toBe("genesis-loan");
    expect(s.selfFunding).toBe(true);
    expect(s.mechanisms).toHaveLength(2);
    expect(s.mechanisms[0].id).toBe("attestation-credit");
    expect(s.mechanisms[1].id).toBe("self-fund-gas");
    expect(s.mechanisms[0].status).toBe("open");
    expect(s.mechanisms[0].creditAvailable).toBe(ATTESTATION_CREDIT_CAP_EXCAL);
    expect(s.mechanisms[0].honesty.collateralIsAttestationNotUtxo).toBe(true);
    expect(s.mechanisms[1].honesty.neverPaysGenesis).toBe(true);
    expect(s.mechanisms[1].memorialGuest.beneficiaryExcluded).toBe(true);
    expect(s.verdict).toBe("READY");
    expect(s.honesty.neverSweepGenesis).toBe(true);
    expect(s.honesty.excalNotBtc).toBe(true);
    expect(s.bip322.kind).toBe("bip322-genesis-attest");
    expect(s.bip173.kind).toBe("bip173-genesis-costume");
  });

  it("summary names both loans and honesty lock", () => {
    const s = composeGenesisLoan({ updatedAt: "2026-08-30T00:00:00.000Z" });
    const text = summarizeGenesisLoan(s);
    expect(text).toMatch(/Attestation Credit Loan/);
    expect(text).toMatch(/Self-Fund Gas Facility/);
    expect(text).toMatch(/not 1-to-1 BTC|not spendable|unspendable|attestation/i);
  });

  it("empty pile marks gas facility empty-after-sweep", () => {
    const s = composeGenesisLoan({ updatedAt: "2026-08-30T00:00:00.000Z", netWei: "0" });
    expect(s.mechanisms[1].status).toBe("empty-after-sweep");
    expect(s.mechanisms[0].status).toBe("open");
  });
});
