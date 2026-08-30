import { describe, expect, it } from "vitest";
import { bitsToTarget, buildBtcCoinbase, hashMeetsTarget } from "./bitcoinBlockMine";
import { createDualKey } from "./caduceusChain";
import { runAlchemicalHunt, summarizeHunt } from "./alchemicalHunt";

describe("bitcoinBlockMine primitives", () => {
  it("builds a BIP34 coinbase paying a recognizable 1… address", () => {
    const dual = createDualKey();
    const cb = buildBtcCoinbase({ dualKey: dual, height: 800_000 });
    expect(cb.minerAddress.startsWith("1")).toBe(true);
    expect(cb.txid).toMatch(/^[0-9a-f]{64}$/);
    expect(cb.valueSats).toBe(312_500_000n);
  });

  it("accepts an easy target so a find is possible in tests", () => {
    const easy = bitsToTarget(0x1f00ffff);
    // all-zero hash always meets any positive target
    expect(hashMeetsTarget(new Uint8Array(32), easy)).toBe(true);
  });
});

describe("alchemicalHunt", () => {
  it("orchestrates alchemy + caduceus window + tetra coinbase + real BTC try", async () => {
    const hunt = await runAlchemicalHunt({ maxHashes: 2_000, bitsOverride: 0x1f00ffff });
    expect(hunt.kind).toBe("alchemical-caduceus-tetra-btc-hunt");
    expect(hunt.alchemy.honesty.mintsNothing).toBe(true);
    expect(hunt.speculative.unsure).toBe(true);
    expect(hunt.tetraNext.coinbase.minerAddress).toBe(hunt.dualKey.primary.btcAddress);
    expect(hunt.bitcoin.coinbase.minerAddress).toBe(hunt.dualKey.primary.btcAddress);
    expect(hunt.bitcoin.honesty.triedForReal).toBe(true);
    expect(hunt.bitcoin.hashesTried).toBeGreaterThan(0);
    // Easy bits should usually find within 2000 hashes; if not, still a valid try.
    if (hunt.bitcoin.found) {
      expect(hunt.bitcoin.submitPayload?.method).toBe("submitblock");
      expect(hunt.bitcoin.submitted).toMatchObject({ live: false });
    }
    const summary = summarizeHunt(hunt);
    expect(summary).toMatch(/Alchemy:/);
    expect(summary).toMatch(/BTC:/);
    expect(summary).toMatch(/Mainnet CPU/i);
  }, 30_000);
});
