import { describe, expect, it } from "vitest";
import {
  AUX_CHAIN_NAME,
  AUXPOW_LAB_KIND,
  buildAuxHeaderRaw,
  buildAuxPowLabStatus,
  buildAuxpowCommitment,
  buildParentHeaderRaw,
} from "./auxpowLab";

describe("auxpowLab", () => {
  it("parent header is 80 bytes", () => {
    const { raw } = buildParentHeaderRaw({
      prevHash: "0".repeat(64),
      merkleRoot: "f".repeat(64),
      timestamp: 1_700_000_000,
      bits: 0x1f00ffff,
      nonce: 0,
    });
    expect(raw.length).toBe(80);
  });

  it("aux commitment starts with auxpow", () => {
    const hash = new Uint8Array(32).fill(0xab);
    const c = buildAuxpowCommitment(hash);
    const prefix = new TextDecoder().decode(c.slice(0, 6));
    expect(prefix).toBe("auxpow");
  });

  it("buildAuxPowLabStatus has kind", () => {
    const s = buildAuxPowLabStatus();
    expect(s.kind).toBe(AUXPOW_LAB_KIND);
    expect(s.chainName).toBe(AUX_CHAIN_NAME);
    expect(s.randomXInvolved).toBe(false);
    expect(s.merkabaIsParentPow).toBe(true);
  });
});
