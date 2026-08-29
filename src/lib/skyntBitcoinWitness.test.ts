import { describe, expect, it } from "vitest";
import { SKYNT_LEDGER_ADDR } from "./zkStarknetClaim";
import { OP_RETURN_HEX } from "./eip7949Excal";
import { UNIFIED_STATE_SIG as PROVENANCE_SIG } from "./skyntProvenance";
import {
  BITCOIN_GENESIS_TXID,
  GENESIS_HASH160,
  POSTED_OP_RETURN_HEX,
  UNIFIED_STATE_SIG,
  buildSkyntBitcoinWitness,
  esploraScriptHash,
  hexContains,
  longestCommonHexBytes,
  opReturnScriptHex,
} from "./skyntBitcoinWitness";

describe("skyntBitcoinWitness", () => {
  it("wraps SKYNT as OP_RETURN 6a14 and does not match posted attestation", () => {
    const w = buildSkyntBitcoinWitness();
    expect(w.skyntLedger).toBe(SKYNT_LEDGER_ADDR);
    expect(w.opReturn.scriptHex).toBe("6a14262067626b978d9ae83188315005847b6b8546b6");
    expect(w.opReturn.scriptHash).toBe(esploraScriptHash(w.opReturn.scriptHex));
    expect(POSTED_OP_RETURN_HEX).toBe(OP_RETURN_HEX);
    expect(w.opReturn.equalsPostedLast20).toBe(false);
    expect(w.opReturn.containsPosted).toBe(false);
    expect(hexContains(POSTED_OP_RETURN_HEX, w.hash160Hex)).toBe(false);
    expect(longestCommonHexBytes(POSTED_OP_RETURN_HEX, w.hash160Hex)).toBeLessThan(3);
  });

  it("refuses to treat 20 bytes as a secp256k1 signature", () => {
    const w = buildSkyntBitcoinWitness();
    expect(w.signatures.tooShortToBeSecpSig).toBe(true);
    expect(w.signatures.bytes).toBe(20);
    expect(w.signatures.secpNeedsBytes).toBe(64);
    expect(w.signatures.bip322.bytes).toBe(65);
    expect(w.signatures.bip322.header).toBe(31);
    expect(w.signatures.bip322.containsSkynt).toBe(false);
    expect(UNIFIED_STATE_SIG).toBe(PROVENANCE_SIG.replace(/^0x/i, ""));
    expect(w.signatures.stateSig.containsSkynt).toBe(false);
    expect(w.signatures.equalsGenesisHash160).toBe(false);
    expect(w.signatures.genesisPubHash160).toBe(GENESIS_HASH160);
    expect(w.derivedTxids.sha256).toHaveLength(64);
    expect(BITCOIN_GENESIS_TXID).toMatch(/^[0-9a-f]{64}$/);
    expect(opReturnScriptHex(POSTED_OP_RETURN_HEX).startsWith("6a18")).toBe(true);
    expect(w.honesty.noPostedHexOverlap).toBe(true);
  });
});
