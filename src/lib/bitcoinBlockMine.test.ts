import { describe, expect, it } from "vitest";
import {
  GENESIS_BITS,
  attemptBitcoinBlockSync,
  hashIsBetter,
  leadingZeroBits,
} from "./bitcoinBlockMine";
import { genesisTip } from "./retrocausalBlockFire";
import { BITCOIN_GENESIS_TXID } from "./skyntBitcoinWitness";

describe("bitcoinBlockMine shares", () => {
  it("counts leading zero bits", () => {
    expect(leadingZeroBits(new Uint8Array(32))).toBe(256);
    const one = new Uint8Array(32);
    one[0] = 0x0f;
    expect(leadingZeroBits(one)).toBe(4);
  });

  it("ranks hashes big-endian", () => {
    const a = new Uint8Array(32);
    const b = new Uint8Array(32);
    b[31] = 1;
    expect(hashIsBetter(a, b)).toBe(true);
    expect(hashIsBetter(b, a)).toBe(false);
  });

  it("finds easy share-difficulty hits faster than a network block", () => {
    const hunt = attemptBitcoinBlockSync({
      meta: { tip: genesisTip(), bits: GENESIS_BITS, prevHash: BITCOIN_GENESIS_TXID },
      maxHashes: 8_192,
      shareBits: 8,
      now: 1_700_000_000_000,
    });
    expect(hunt.hashesTried).toBe(8_192);
    expect(hunt.shareHits).toBeGreaterThan(0);
    expect(hunt.found).toBe(false);
    expect(hunt.bestHash).toMatch(/^00[0-9a-f]{62}$/);
    expect(hunt.bestLeadingZeros).toBeGreaterThanOrEqual(8);
  });
});
