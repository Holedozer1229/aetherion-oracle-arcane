import { describe, expect, it } from "vitest";
import { hexagramSequenceHash, toHex } from "./hexagramSequenceHash";
import {
  DEFAULT_PREIMAGE_WORDLIST,
  merkabaPreimageSearch,
  merkabaReverseTraceLines,
  merkabaReverseVerdict,
  reverseMerkabaGeometrySteps,
} from "./merkabaReverse";

describe("merkabaReverse", () => {
  const helloDigest = toHex(hexagramSequenceHash("hello"));
  const emptyDigest = toHex(hexagramSequenceHash(""));

  it("reverseMerkabaGeometrySteps returns six symbolic inverse labels", () => {
    const steps = reverseMerkabaGeometrySteps(helloDigest);
    expect(steps).toHaveLength(6);
    expect(steps[0].stepId).toBe("merkaba_seal");
    expect(steps[5].stepId).toBe("hexagram_fold");
    expect(steps.every((s) => s.invertible === false)).toBe(true);
    expect(steps.every((s) => s.note.includes(helloDigest.slice(0, 16)))).toBe(true);
  });

  it("finds hello preimage via dictionary search", () => {
    const r = merkabaPreimageSearch(helloDigest, { wordlist: DEFAULT_PREIMAGE_WORDLIST });
    expect(r.status).toBe("FOUND");
    expect(r.preimage).toBe("hello");
    expect(r.method).toBe("dictionary");
  });

  it("finds empty string preimage via dictionary search", () => {
    const r = merkabaPreimageSearch(emptyDigest, { wordlist: DEFAULT_PREIMAGE_WORDLIST });
    expect(r.status).toBe("FOUND");
    expect(r.preimage).toBe("");
    expect(r.method).toBe("dictionary");
  });

  it("reports INFEASIBLE for random 256-bit digest outside lab space", () => {
    const randomDigest =
      "deadbeefcafebabe0123456789abcdef0123456789abcdef0123456789abcdef";
    const r = merkabaPreimageSearch(randomDigest, {
      wordlist: ["hello"],
      methods: ["dictionary"],
      maxBytes: 1,
    });
    expect(r.status).toBe("NOT_FOUND");
    expect(r.preimage).toBeUndefined();
  });

  it("merkabaReverseVerdict states dual SHA256 preimage infeasibility", () => {
    const v = merkabaReverseVerdict();
    expect(v.preimageFeasibility).toMatch(/infeasible/i);
    expect(v.rails.some((r) => /NOT break SHA-256/i.test(r))).toBe(true);
    expect(v.labScope).toMatch(/Grover/i);
  });

  it("merkabaReverseTraceLines includes search status and rails", () => {
    const lines = merkabaReverseTraceLines(helloDigest);
    expect(lines.some((l) => l.includes("MERKABA REVERSE LAB"))).toBe(true);
    expect(lines.some((l) => l.includes("status · FOUND"))).toBe(true);
    expect(lines.some((l) => l.includes("preimage · \"hello\""))).toBe(true);
  });

  it("does not reverse full digest without lab hit", () => {
    const unknown = toHex(hexagramSequenceHash("this-is-not-in-the-lab-wordlist-xyz"));
    const r = merkabaPreimageSearch(unknown, {
      wordlist: ["hello", ""],
      methods: ["dictionary"],
      maxBytes: 1,
    });
    expect(r.status).toBe("NOT_FOUND");
    expect(r.preimage).toBeUndefined();
  });
});
