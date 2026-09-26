import { describe, expect, it } from "vitest";
import {
  buildUnityFieldReceipt,
  parseUnityFieldCalldata,
  unityFieldInscriptionCalldata,
  unityFieldReceiptPreimage,
  unityFieldReceiptSeal,
  verifyUnityFieldReceiptFromCalldata,
} from "./unityFieldReceipt";

describe("unityFieldReceipt", () => {
  it("seal is deterministic from x,v,u inputs", () => {
    const a = unityFieldReceiptSeal({ x: 1, v: 0, u: 0 });
    const b = unityFieldReceiptSeal({ x: 1, v: 0, u: 0 });
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("preimage encodes unity=1 at default anchor", () => {
    const p = unityFieldReceiptPreimage({ x: 1, v: 0, u: 0 });
    expect(p).toContain("unity=1");
    expect(p).toContain("x=1.0000000000000000");
  });

  it("round-trips calldata parse and verify", () => {
    const receipt = buildUnityFieldReceipt();
    const data = unityFieldInscriptionCalldata(receipt.calldataPreview);
    const result = verifyUnityFieldReceiptFromCalldata(data);
    expect(result.ok).toBe(true);
    expect(result.sealMatches).toBe(true);
    expect(result.unityHolds).toBe(true);
    expect(result.parsed.x).toBe(1);
  });

  it("parseUnityFieldCalldata extracts seal", () => {
    const receipt = buildUnityFieldReceipt();
    const parsed = parseUnityFieldCalldata(receipt.calldataPreview);
    expect(parsed.seal.toLowerCase()).toBe(receipt.seal.toLowerCase());
    expect(parsed.prefix).toBe("AETHERION_UNITY_FIELD_RECEIPT_v1");
  });

  it("rejects tampered seal", () => {
    const receipt = buildUnityFieldReceipt();
    const tampered = receipt.calldataPreview.replace(receipt.seal, `${receipt.seal.slice(0, -1)}0`);
    const result = verifyUnityFieldReceiptFromCalldata(tampered);
    expect(result.ok).toBe(false);
    expect(result.sealMatches).toBe(false);
  });
});
