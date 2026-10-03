import { describe, expect, it } from "vitest";
import {
  SPECULATIVE_WINDOW_RAD,
  scoreSpeculativeWindow,
  speculativeFireAtTip,
} from "./speculativeFireWindow";
import { createDualKey } from "./caduceusChain";

describe("speculativeFireWindow", () => {
  it("marks itself unsure with low confidence", () => {
    const w = scoreSpeculativeWindow(Date.UTC(2026, 7, 30, 2, 0, 0));
    expect(w.unsure).toBe(true);
    expect(w.confidence).toBe("low");
    expect(w.fundamentalHz).toBe(7.83);
    expect(w.note).toMatch(/unproven/i);
  });

  it("is in-window only near a rising zero-crossing", () => {
    // Find a sample near phase ~0 by scanning a few hundred ms of genesis-era time.
    let foundIn = false;
    let foundOut = false;
    for (let ms = 0; ms < 2000; ms += 5) {
      const w = scoreSpeculativeWindow(ms);
      if (w.inWindow) foundIn = true;
      else foundOut = true;
      if (w.inWindow) {
        expect(w.distanceToRisingEdge).toBeLessThanOrEqual(SPECULATIVE_WINDOW_RAD + 1e-9);
      }
    }
    expect(foundIn).toBe(true);
    expect(foundOut).toBe(true);
  });

  it("still fires the next-block coinbase whether or not the window is open", () => {
    const tip = { height: 50, hash: "cd".repeat(32), source: "simulated" as const };
    const fire = speculativeFireAtTip(tip, Date.now(), createDualKey());
    expect(fire.nextHeight).toBe(51);
    expect(fire.coinbase.minerAddress.startsWith("1")).toBe(true);
    expect(fire.speculative.unsure).toBe(true);
    expect(fire.standardsPreflight.ok).toBe(true);
    expect(fire.standardsPreflight.activeStandards).toContain("BIP-340");
  });
});
