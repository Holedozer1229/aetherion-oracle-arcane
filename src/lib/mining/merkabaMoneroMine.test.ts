import { describe, expect, it } from "vitest";
import {
  buildMerkabaMoneroJob,
  buildMerkabaXmrigConfig,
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

  it("builds job with quantum seal and lane priorities", () => {
    const job = buildMerkabaMoneroJob({
      tetraTipHash: "abc" + "0".repeat(61),
      quantumRoot: "3e0f5a207da18f8b2472eb29f1c4911b739fd696df2af312e087cd4e0e49aacf",
      network: {
        height: 3_000_000,
        difficulty: 1e12,
        hashRate: 1e9,
        source: "test",
        fetchedAt: new Date().toISOString(),
      },
      cpuThreads: 4,
    });
    expect(job.kind).toBe("merkaba-monero-job");
    expect(job.version).toBe("1.2.0");
    expect(job.algorithm).toBe("rx/0");
    expect(job.merkabaSeal).toHaveLength(64);
    expect(job.extradimensional.extradimensionalSeal).toHaveLength(64);
    expect(job.extradimensional.coordinates.dimensions.lifted).toBe(14);
    expect(job.quantumRoot).toHaveLength(64);
    expect(job.lanePriorities).toHaveLength(6);
    expect(job.honesty).toBe(MERKABA_MONERO_HONESTY);
    expect(job.maskVerdict).toBe("CANNOT_MINE_MAINNET_WITH_MERKABA_HASH");
  });

  it("builds xmrig config with msr and grover-weighted rx", () => {
    const job = buildMerkabaMoneroJob({
      tetraTipHash: "abc" + "0".repeat(61),
      network: {
        height: 100,
        difficulty: 1e12,
        hashRate: 1e9,
        source: "test",
        fetchedAt: new Date().toISOString(),
      },
      cpuThreads: 4,
    });
    const cfg = buildMerkabaXmrigConfig(job, "4TestWalletAddress") as {
      cpu: { msr: boolean; rx: { threads: number }[] };
      pools: { pass: string; url: string }[];
    };
    expect(cfg.cpu.msr).toBe(true);
    expect(cfg.cpu.rx.length).toBeGreaterThan(0);
    expect(cfg.pools.length).toBeGreaterThanOrEqual(3);
    expect(cfg.pools[0]!.pass).toMatch(/^quantum=/);
    expect(cfg.pools[0]!.pass).toMatch(/extradim=/);
    expect(cfg.pools.map((p) => p.url)).toContain("gulf.moneroocean.stream:443");
  });
});
