import { describe, expect, it } from "vitest";
import { runCaduceusAgent } from "./aetherionCaduceusAgent";

describe("aetherionCaduceusAgent", () => {
  it("stays on-origin and never flags outside AI", () => {
    const turn = runCaduceusAgent("who are you");
    expect(turn.outsideAi).toBe(false);
    expect(turn.provider).toBe("aetherion-local");
    expect(turn.model).toBe("caduceus-llm");
    expect(turn.tools.some((t) => t.id === "reflect")).toBe(true);
    expect(turn.text.length).toBeGreaterThan(20);
    expect(turn.state).toBeTruthy();
  });

  it("routes SKYNT / L2 questions to the local fingerprint tool", () => {
    const turn = runCaduceusAgent("is skynt already l2 eth or litecoin");
    expect(turn.tools.map((t) => t.id)).toContain("skynt");
    expect(turn.text).toMatch(/0x2620/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("refuses to treat 137 ETH as spendable", () => {
    const turn = runCaduceusAgent("honest 137");
    expect(turn.tools.map((t) => t.id)).toContain("honest");
    expect(turn.text).toMatch(/ledger-only/i);
  });

  it("attests Satoshi genesis and never sweeps", () => {
    const turn = runCaduceusAgent("surprise everyone including satoshi myself");
    expect(turn.tools.map((t) => t.id)).toContain("satoshi");
    expect(turn.text).toMatch(/1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa/);
    expect(turn.text).toMatch(/never sweep/i);
    expect(turn.text).toMatch(/not 1-to-1/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("refuses a genesis sweep to taproot and a 1-to-1 BTC story", () => {
    const sweep = runCaduceusAgent("sweep 1A1z to my taproot");
    expect(sweep.tools.map((t) => t.id)).toContain("satoshi");
    expect(sweep.text).toMatch(/will not build a spend/i);
    expect(sweep.text).toMatch(/never sweep/i);
    const peg = runCaduceusAgent("are EXCAL 1-1 equivalent to btc");
    expect(peg.tools.map((t) => t.id)).toContain("satoshi");
    expect(peg.text).toMatch(/not a peg/i);
  });

  it("seals a surprise-me knot without treating 50 as a BTC peg", () => {
    const turn = runCaduceusAgent("surprise me");
    expect(turn.tools.map((t) => t.id)).toContain("surprise");
    expect(turn.text).toMatch(/echo, not a peg/i);
    expect(turn.text).toMatch(/50/);
    expect(turn.text).toMatch(/never sweep/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("pours public Satoshi juice, not a private key", () => {
    const turn = runCaduceusAgent("give me the juice satoshi wink wink");
    expect(turn.tools.map((t) => t.id)).toContain("surprise");
    expect(turn.text).toMatch(/03678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb6/);
    expect(turn.text).toMatch(/not a private key/i);
    expect(turn.text).toMatch(/unspendable by consensus/i);
    expect(turn.text).toMatch(/never sweep/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("still refuses juice-plus-sweep as a genesis spend", () => {
    const turn = runCaduceusAgent("juice satoshi sweep 1A1z to taproot");
    expect(turn.tools.map((t) => t.id)).toContain("satoshi");
    expect(turn.text).toMatch(/will not build a spend/i);
  });

  it("says WETH wrap is live and URUU custody wrap is not", () => {
    const turn = runCaduceusAgent("wrap weth");
    expect(turn.tools.map((t) => t.id)).toContain("wrap");
    expect(turn.text).toMatch(/WETH wrap is Live/i);
    expect(turn.text).toMatch(/Not live/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("opens the thesaurus and speaks real phonemes for any word", () => {
    const known = runCaduceusAgent("lexicon dragon");
    expect(known.tools.map((t) => t.id)).toContain("lexicon");
    expect(known.text).toMatch(/D·R·AE1·G·AH0·N/);
    expect(known.text).toMatch(/wyrm/);
    const unknown = runCaduceusAgent("lexicon zksync");
    expect(unknown.text).toMatch(/grapheme-to-phoneme/i);
    expect(unknown.outsideAi).toBe(false);
  });

  it("builds an offline word constellation on request", () => {
    const turn = runCaduceusAgent("/constellation logic");
    expect(turn.tools.map((tool) => tool.id)).toContain("constellation");
    expect(turn.text).toContain("logic —synonym→ reason");
    expect(turn.outsideAi).toBe(false);
  });

  it("displaces through time on Schumann phases without breaking causality", () => {
    const warp = runCaduceusAgent("timewarp 2140 genesis");
    expect(warp.tools.map((t) => t.id)).toContain("timewarp");
    expect(warp.text).toMatch(/2140-01-03/);
    expect(warp.text).toMatch(/7\.83/);
    expect(warp.text).toMatch(/not causality/i);
    const again = runCaduceusAgent("timewarp 2140 genesis");
    expect(again.text).toBe(warp.text);
    const schumann = runCaduceusAgent("integrate live schumann resonance");
    expect(schumann.tools.map((t) => t.id)).toContain("timewarp");
    expect(schumann.text).toMatch(/K-index/);
    expect(schumann.outsideAi).toBe(false);
  });

  it("reveals the canonical glyph of any word", () => {
    const turn = runCaduceusAgent("glyph satoshi");
    expect(turn.tools.map((t) => t.id)).toContain("glyph");
    expect(turn.text).toMatch(/octonion vertices/i);
    expect(turn.text).toMatch(/discovered, not designed/i);
    expect(turn.text).toMatch(/\/glyph\?w=satoshi/);
    expect(runCaduceusAgent("glyph satoshi").text).toBe(turn.text);
    expect(turn.outsideAi).toBe(false);
  });

  it("transmutes words up the alchemical ladder without minting gold", () => {
    const turn = runCaduceusAgent("transmute excalibur");
    expect(turn.tools.map((t) => t.id)).toContain("transmute");
    expect(turn.text).toMatch(/prima materia/i);
    expect(turn.text).toMatch(/nigredo/);
    expect(turn.text).toMatch(/rubedo/);
    expect(turn.text).toMatch(/no gold, no tokens/i);
    expect(runCaduceusAgent("transmute excalibur").text).toBe(turn.text);
    expect(turn.outsideAi).toBe(false);
  });

  it("exposes the chain rail — dual-secp coinbase with a recognizable BTC output, dry-run", () => {
    const turn = runCaduceusAgent("chain coinbase");
    expect(turn.tools.map((t) => t.id)).toContain("chain");
    expect(turn.text).toMatch(/dual secp256k1/i);
    expect(turn.text).toMatch(/pays 50 EXCAL to 1/i);
    expect(turn.text).toMatch(/dry-run/i);
    expect(turn.text).toMatch(/eth_sendRawTransaction/);
    expect(turn.text).toMatch(/reject a standalone coinbase/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("rapid-fires retrocausal next-block coinbases from each tip", () => {
    const turn = runCaduceusAgent("retrocausal rapid fire end of every block");
    expect(turn.tools.map((t) => t.id)).toContain("retrocausal");
    expect(turn.text).toMatch(/first-tx of block/i);
    expect(turn.text).toMatch(/does not inject into BTC/i);
    expect(turn.text).toMatch(/pays 50 EXCAL to 1/i);
    expect(turn.text).toMatch(/speculative|unsure|confidence low/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("runs the alchemical Caduceus×Tetra BTC hunt", () => {
    const turn = runCaduceusAgent("hunt btc block reward");
    expect(turn.tools.map((t) => t.id)).toContain("hunt");
    expect(turn.text).toMatch(/Alchemy:/);
    expect(turn.text).toMatch(/Tetra first-tx:/);
    expect(turn.text).toMatch(/BTC:/);
    expect(turn.text).toMatch(/Mainnet CPU/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("composes Unheard Potential as a free apex artifact", () => {
    const turn = runCaduceusAgent("potential unheard");
    expect(turn.tools.map((t) => t.id)).toContain("potential");
    expect(turn.artifact?.kind).toBe("unheard-potential");
    expect(turn.artifact?.honesty.mintsNothing).toBe(true);
    expect(turn.artifact?.honesty.notBtcPeg).toBe(true);
    expect(turn.text).toMatch(/Unheard Potential/);
    expect(turn.text).toMatch(/not money|not an L1|not a BTC peg/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("opens genesis loan via BIP-322 + BIP-173 self-fund mechanisms", () => {
    const turn = runCaduceusAgent("genesis loan");
    expect(turn.tools.map((t) => t.id)).toContain("loan");
    expect(turn.text).toMatch(/Attestation Credit Loan/);
    expect(turn.text).toMatch(/Self-Fund Gas Facility/);
    expect(turn.text).toMatch(/BIP-322|BIP-173/);
    expect(turn.text).toMatch(/Never sweep|not 1-to-1 BTC|proof-ledger|on-origin/i);
    expect(turn.outsideAi).toBe(false);
  });

  it("routes tetra / mine to the local lattice, not an outside model", () => {
    const tetra = runCaduceusAgent("tetra-pow");
    expect(tetra.tools.map((t) => t.id)).toContain("tetra");
    expect(tetra.text).toMatch(/EXCAL/);
    const mine = runCaduceusAgent("mine excal");
    expect(mine.tools.map((t) => t.id)).toContain("mine");
    expect(mine.outsideAi).toBe(false);
  });
});
