import { describe, expect, it } from "vitest";
import {
  buildMerkabaMoneroJob,
  merkabaSixFoldNonceLanes,
  MERKABA_MONERO_HONESTY,
} from "./merkabaMoneroMine";

describe("merkabaMoneroMine", () => {
  it("partitions six nonce lanes", () => {
    const lanes = merkabaSixFoldNonceLanes("a".repeat(64));
    expect(lanes).toHaveLength(6);
    expect(lanes[0]!.nonceStart).toBe(0);
    expect(lanes[5]!.nonceEnd).toBe(0xffffffff);
  });

  it("builds job with merkaba seal", () => {
    const job = buildMerkabaMoneroJob({
      tetraTipHash: "abc" + "0".repeat(61),
      network: {
        height: 3_000_000,
        difficulty: 1e12,
        hashRate: 1e9,
        source: "test",
        fetchedAt: new Date().toISOString(),
      },
    });
    expect(job.kind).toBe("merkaba-monero-job");
    expect(job.algorithm).toBe("rx/0");
    expect(job.merkabaSeal).toHaveLength(64);
    expect(job.honesty).toBe(MERKABA_MONERO_HONESTY);
    expect(job.powNote).toMatch(/RandomX/i);
  });

  it("supports tm-pow algorithm for EXCAL lab", () => {
    const job = buildMerkabaMoneroJob({
      tetraTipHash: "def" + "0".repeat(61),
      algorithm: "tm-pow",
      network: {
        height: 100,
        difficulty: 1,
        hashRate: 1,
        source: "test",
        fetchedAt: new Date().toISOString(),
      },
    });
    expect(job.algorithm).toBe("tm-pow");
    expect(job.powNote).toMatch(/TM-PoW/i);
    expect(job.honesty).toMatch(/NOT on Monero/i);
  });
});
