import { describe, expect, it } from "vitest";
import {
  POSTED_DISPLAY_MESSAGE_HASH,
  buildEipConformance,
  onChainGenesisMessageHash,
  parseBip322Eip2,
  postedDisplayHashIs33Bytes,
} from "./eipConformance";
import { eip7949Conformant } from "./eip7949Genesis";
import { GENESIS_SIGNATURE_HEX } from "./eip7949Excal";

describe("eipConformance", () => {
  it("parses the posted BIP-322 sig as EIP-2 low-s v=27", () => {
    const p = parseBip322Eip2();
    expect(p.bytes).toBe(65);
    expect(p.header).toBe(31);
    expect(p.recoveryId).toBe(0);
    expect(p.ethereumV).toBe(27);
    expect(p.lowS).toBe(true);
    expect(p.conformant).toBe(true);
    expect(p.r).toBe("0xdad93159a7977c32132b7a009f12407090f959f5e766e427c1d85d85a4701eb8");
    expect(`${p.header.toString(16)}${p.r.slice(2)}${p.s.slice(2)}`).toBe(GENESIS_SIGNATURE_HEX.slice(2));
  });

  it("flags the posted display hash as 33 bytes and computes on-chain keccak", () => {
    expect(postedDisplayHashIs33Bytes()).toBe(true);
    expect(POSTED_DISPLAY_MESSAGE_HASH.replace(/^0x/, "").length).toBe(66);
    expect(onChainGenesisMessageHash()).toMatch(/^0x[a-f0-9]{64}$/);
    expect(onChainGenesisMessageHash()).not.toBe(POSTED_DISPLAY_MESSAGE_HASH);
  });

  it("marks all four Camelot EIPs conformant without minting 137 ETH", () => {
    expect(eip7949Conformant()).toBe(true);
    const report = buildEipConformance();
    expect(report.checks.map((c) => c.id)).toEqual(["eip-2", "eip-6", "eip-3326", "eip-7949"]);
    expect(report.checks.every((c) => c.status === "conformant")).toBe(true);
    expect(report.honesty.doesNotMint137Eth).toBe(true);
    expect(report.honesty.doNotSweepPostedAlloc).toBe(true);
  });
});
