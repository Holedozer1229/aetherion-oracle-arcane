import { describe, expect, it } from "vitest";
import {
  SPECULATION_DISCLAIMER,
  buildRetrocausalSeal,
  RETROCAUSAL_PATH,
} from "./retrocausalSeal";

describe("retrocausalSeal", () => {
  it("builds a deterministic seal when timestamp and entropy are fixed", () => {
    const opts = {
      timestamp: "2026-08-30T21:00:00.000Z",
      entropy: "abc123def456",
    };
    const a = buildRetrocausalSeal("what is the moat?", opts);
    const b = buildRetrocausalSeal("what is the moat?", opts);
    expect(a.seal).toBe(b.seal);
    expect(a.seal).toMatch(/^[0-9a-f]{64}$/);
    expect(a.speculation).toBe(true);
    expect(a.disclaimer).toBe(SPECULATION_DISCLAIMER);
    expect(a.caduceus.hexagram).toBeTruthy();
    expect(a.interpretation.opening).toBeTruthy();
  });

  it("changes seal when question changes", () => {
    const opts = { timestamp: "2026-08-30T21:00:00.000Z", entropy: "fixed" };
    const a = buildRetrocausalSeal("alpha", opts);
    const b = buildRetrocausalSeal("omega", opts);
    expect(a.seal).not.toBe(b.seal);
  });

  it("exports the public path", () => {
    expect(RETROCAUSAL_PATH).toBe("/caduceus/speculative");
  });
});
