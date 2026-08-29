import { describe, expect, it } from "vitest";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { CREATE2_SALT32, EXCAL_POSTED_ALLOC } from "./eip7949Excal";
import {
  UMBRELLA_CREATE2_PREDICTED,
  UMBRELLA_SALT32,
  buildUmbrellaRecovery,
  encodeUmbrellaInitCode,
  predictUmbrellaCreate2,
  recoveryRails,
  umbrellaLeaf,
} from "./umbrellaBackstop";

describe("umbrellaBackstop", () => {
  it("uses a distinct CREATE2 salt and never targets the posted Remix alloc", () => {
    expect(UMBRELLA_SALT32).not.toBe(CREATE2_SALT32);
    const init = encodeUmbrellaInitCode("0x6080604052", TREASURE_VAULT, TREASURE_VAULT);
    const addr = predictUmbrellaCreate2(init);
    expect(addr).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(addr.toLowerCase()).not.toBe(EXCAL_POSTED_ALLOC.toLowerCase());
    expect(UMBRELLA_CREATE2_PREDICTED).toBe("0xFc6C6be808783b8e44C86474aCf7f2acAF4e9616");
  });

  it("hashes the own vacuum leaf and refuses 137 ETH as L1 cover", () => {
    expect(umbrellaLeaf()).toMatch(/^0x[a-f0-9]{64}$/);
    const report = buildUmbrellaRecovery({ operatorWei: 0n, live: true });
    expect(report.broadcast).toBe("FAIL_CLOSED");
    expect(report.honesty.doesNotMint137Eth).toBe(true);
    expect(report.honesty.doesNotSweepStrangers).toBe(true);
    expect(report.honesty.mettalexNotLive).toBe(true);
    expect(report.refused).toContain(EXCAL_POSTED_ALLOC);
    expect(report.blockers).toContain("operator_l1_empty");
    expect(report.blockers).toContain("ledger_137_not_l1");
    expect(report.hierarchy).toEqual(["backstop", "reserve", "socialize"]);
    expect(recoveryRails().every((r) => r.live === false)).toBe(true);
  });
});
