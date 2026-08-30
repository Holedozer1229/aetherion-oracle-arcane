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

  it("says WETH wrap is live and URUU custody wrap is not", () => {
    const turn = runCaduceusAgent("wrap weth");
    expect(turn.tools.map((t) => t.id)).toContain("wrap");
    expect(turn.text).toMatch(/WETH wrap is Live/i);
    expect(turn.text).toMatch(/Not live/i);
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
