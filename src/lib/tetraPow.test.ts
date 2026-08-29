import { describe, expect, it } from "vitest";
import {
  SATOSHI_GENESIS_ADDRESS,
  SATOSHI_GENESIS_TXID,
  SATOSHI_NEVER_SWEEP,
  TETRA_REWARD,
  TETRA_TICK,
  buildGenesis,
  buildTetraView,
  draftNextBlock,
  hashBlock,
  meetsDifficulty,
  mineBlock,
  quantumRoot,
  satoshiAttestation,
  tetraHash,
  unsignedBlock,
  verifyBlock,
} from "./tetraPow";

describe("tetraPow", () => {
  it("hashes four SHA-256 lanes deterministically", () => {
    const a = tetraHash(new TextEncoder().encode("caduceus"));
    const b = tetraHash(new TextEncoder().encode("caduceus"));
    expect(Buffer.from(a).toString("hex")).toBe(Buffer.from(b).toString("hex"));
    expect(a.length).toBe(32);
  });

  it("enforces leading-zero difficulty bits", () => {
    expect(meetsDifficulty("00ab", 8)).toBe(true);
    expect(meetsDifficulty("01ab", 8)).toBe(false);
    expect(meetsDifficulty("007f", 9)).toBe(true);
    expect(meetsDifficulty("0080", 9)).toBe(false);
  });

  it("mines and verifies a low-bit genesis", () => {
    const genesis = buildGenesis(8);
    expect(genesis.height).toBe(0);
    expect(genesis.tick).toBe(TETRA_TICK);
    expect(genesis.reward).toBe(TETRA_REWARD);
    expect(verifyBlock(genesis)).toBe(true);
    expect(meetsDifficulty(genesis.hash, 8)).toBe(true);
    expect(quantumRoot(genesis.nodes)).toBe(genesis.quantumRoot);
    expect(hashBlock(unsignedBlock(genesis))).toBe(genesis.hash);
  });

  it("chains a second block from the tip", () => {
    const genesis = buildGenesis(8);
    const next = mineBlock(draftNextBlock(genesis, "test-cpu"));
    expect(verifyBlock(next, genesis)).toBe(true);
    expect(next.height).toBe(1);
    expect(next.prevHash).toBe(genesis.hash);
  });

  it("attests Satoshi genesis and refuses a sweep story", () => {
    const s = satoshiAttestation();
    expect(s.address).toBe(SATOSHI_GENESIS_ADDRESS);
    expect(s.txid).toBe(SATOSHI_GENESIS_TXID);
    expect(s.neverSweep).toBe(true);
    expect(s.note).toBe(SATOSHI_NEVER_SWEEP);
    const view = buildTetraView([buildGenesis(8)]);
    expect(view.satoshi.neverSweep).toBe(true);
    expect(view.satoshi.notBtcPeg).toMatch(/not 1-to-1/i);
    expect(view.honesty.ledgerExcalNotL1).toBe(true);
    expect(view.honesty.doesNotMint137Eth).toBe(true);
    expect(view.honesty.excalNotBtc).toBe(true);
    expect(view.honesty.cannotSweepGenesis).toBe(true);
    expect(view.honesty.notOneToOneBtc).toBe(true);
    expect(view.nodes[0]?.id).toBe("satoshi");
    expect(view.nodes[0]?.anchor).toBe(SATOSHI_GENESIS_ADDRESS);
  });
});
