import { describe, expect, it } from "vitest";
import { COMPRESSED_PUBKEY } from "./eip7949Excal";
import { SATOSHI_GENESIS_ADDRESS, TETRA_REWARD } from "./tetraPow";
import { BITCOIN_GENESIS_SUBSIDY, SATOSHI_JUICE_PUBLIC, buildSurpriseSeal } from "./surpriseSeal";

describe("surpriseSeal", () => {
  it("knots guests and names the 50-echo without a BTC peg", () => {
    const a = buildSurpriseSeal("surprise me");
    const b = buildSurpriseSeal("surprise me");
    expect(a.seal).toBe(b.seal);
    expect(a.seal).toMatch(/^[0-9a-f]{64}$/);
    expect(a.rhyme.btcGenesisSubsidy).toBe(50);
    expect(a.rhyme.tetraReward).toBe(TETRA_REWARD);
    expect(a.rhyme.btcGenesisSubsidy).toBe(BITCOIN_GENESIS_SUBSIDY);
    expect(a.honesty.notOneToOneBtc).toBe(true);
    expect(a.honesty.neverSweep).toBe(true);
    expect(a.honesty.noPrivateKeys).toBe(true);
    expect(a.honesty.publicPubkeyIsNotAPrivateKey).toBe(true);
    expect(a.guests.satoshi).toBe(SATOSHI_GENESIS_ADDRESS);
    expect(a.guests.juicePublic).toBe(COMPRESSED_PUBKEY);
    expect(a.guests.juicePublic).toBe(SATOSHI_JUICE_PUBLIC);
    expect(a.rhyme.note).toMatch(/echo, not a peg/i);
    expect(a.honesty.note).toMatch(/not a private key/i);
    expect(a.honesty.genesisCoinbaseUnspendableByConsensus).toBe(true);
    expect(a.honesty.note).toMatch(/unspendable by consensus/i);
  });

  it("changes the seal when the seed changes", () => {
    expect(buildSurpriseSeal("surprise me").seal).not.toBe(buildSurpriseSeal("another").seal);
  });
});
