import { describe, expect, it } from "vitest";
import {
  tetraMerkabaPow,
  tetraMerkabaPowDetailed,
  merkabaSixFoldScratchpad,
  mineTetraMerkabaPow,
  tmPowVsRandomXMatrix,
  TM_POW_HONESTY,
} from "./tetraMerkabaPow";
import { hexagramSequenceHash } from "../sacredGeometry/hexagramSequenceHash";
import { tetraHash } from "../tetraPow";

describe("tetraMerkabaPow", () => {
  it("produces 32-byte digest", () => {
    const d = tetraMerkabaPow(new TextEncoder().encode("hello"));
    expect(d.length).toBe(32);
  });

  it("differs from pure tetra or pure merkaba alone", () => {
    const pre = new TextEncoder().encode("tm-pow-test");
    const tm = tetraMerkabaPow(pre, { scratchpadKiB: 64, rounds: 256 });
    const t = tetraHash(pre);
    const m = hexagramSequenceHash(pre, { mode: "geometry" });
    const tmHex = Buffer.from(tm).toString("hex");
    expect(tmHex).not.toBe(Buffer.from(t).toString("hex"));
    expect(tmHex).not.toBe(Buffer.from(m).toString("hex"));
  });

  it("scratchpad is deterministic", () => {
    const seed = new Uint8Array(32).fill(7);
    const a = merkabaSixFoldScratchpad(seed, 4096);
    const b = merkabaSixFoldScratchpad(seed, 4096);
    expect(Buffer.from(a).equals(b)).toBe(true);
  });

  it(
    "mines at easy difficulty",
    () => {
      const result = mineTetraMerkabaPow({
        buildPreimage: (n) => {
          const b = new Uint8Array(8);
          new DataView(b.buffer).setUint32(0, n, true);
          return b;
        },
        bits: 6,
        maxHashes: 50_000,
        powOptions: { scratchpadKiB: 8, rounds: 32 },
      });
      expect(result.found).toBe(true);
      expect(result.digestHex).toBeTruthy();
    },
    30_000,
  );

  it("documents RandomX incompatibility on Monero", () => {
    const matrix = tmPowVsRandomXMatrix();
    expect(matrix.find((r) => r.feature.includes("Monero"))?.tmPow).toMatch(/Not accepted/i);
    expect(TM_POW_HONESTY).toMatch(/NOT satisfy Monero/i);
  });

  it("detailed trace includes phases", () => {
    const d = tetraMerkabaPowDetailed(new TextEncoder().encode("x"), { rounds: 64, scratchpadKiB: 32 });
    expect(d.tetraIngressHex).toHaveLength(64);
    expect(d.programSeedHex).toHaveLength(64);
    expect(d.rounds).toBe(64);
  });
});
