import { describe, expect, it } from "vitest";
import {
  buildMineNetworkRegistry,
  crossChainMineTraceLines,
  detectAvailableNetworks,
  runCrossChainMine,
  runNetworkMine,
} from "./crossChainCpuMine";

describe("crossChainCpuMine", () => {
  it("registers all expected networks", () => {
    const registry = buildMineNetworkRegistry();
    const ids = registry.map((n) => n.id);
    expect(ids).toContain("tetra-pow-excal");
    expect(ids).toContain("bitcoin-mainnet");
    expect(ids).toContain("stacks-stx-ore");
    expect(ids).toContain("monero-randomx-sim");
    expect(ids).toContain("zksync-era-micro");
    expect(ids.length).toBeGreaterThanOrEqual(10);
  });

  it("always includes local CPU networks without RPC", () => {
    const available = detectAvailableNetworks({});
    expect(available).toContain("tetra-pow-excal");
    expect(available).toContain("bitcoin-mainnet");
    expect(available).toContain("stacks-stx-ore");
    expect(available).toContain("monero-randomx-sim");
  });

  it("detects RPC-backed networks from env", () => {
    const available = detectAvailableNetworks({
      zksyncRpc: "https://mainnet.era.zksync.io",
      baseRpc: "https://mainnet.base.org",
    });
    expect(available).toContain("zksync-era-micro");
    expect(available).toContain("base-micro-gas");
  });

  it("mines Tetra-PoW locally with FOUND verdict", async () => {
    const r = await runNetworkMine("tetra-pow-excal", { tetraBits: 10 });
    expect(r.attempted).toBe(true);
    expect(r.found).toBe(true);
    expect(r.verdict).toBe("FOUND");
    expect(r.rewardLabel).toMatch(/EXCAL/);
  });

  it("bitcoin mainnet returns NO_FIND on CPU (expected)", async () => {
    const r = await runNetworkMine("bitcoin-mainnet", { btcMaxHashes: 100 });
    expect(r.attempted).toBe(true);
    expect(r.found).toBe(false);
    expect(r.verdict).toBe("NO_FIND");
    expect(r.cpuWinnable).toBe(false);
  });

  it("mines STX ore shares locally with ledger label", async () => {
    const r = await runNetworkMine("stacks-stx-ore", { stxOreBits: 8, stxOreMaxHashes: 300_000 });
    expect(r.attempted).toBe(true);
    expect(r.token).toMatch(/STX-ORE/);
    expect(r.honesty).toMatch(/ledger|PoX|stacking/i);
    if (r.found) {
      expect(r.rewardUnits).toBeGreaterThan(0);
      expect(r.rewardLabel).toMatch(/ledger/);
    }
  });

  it("runs parallel cross-chain mine dry-run report", async () => {
    const report = await runCrossChainMine({ maxWorkers: 3, env: { btcMaxHashes: 50, tetraBits: 10, stxOreBits: 8 } });
    expect(report.kind).toBe("cross-chain-mine");
    expect(report.results.length).toBeGreaterThan(0);
    expect(report.honesty.mainnetCpuNotWinnable).toBe(true);
    expect(report.honestSummary).toMatch(/137 ETH|Mainnet BTC|dry-run/i);
  });

  it("emits trace lines without fake profit language", () => {
    const report = runCrossChainMine({ maxWorkers: 2, env: { tetraBits: 10, btcMaxHashes: 10 } });
    return report.then((r) => {
      const text = crossChainMineTraceLines(r).join("\n");
      expect(text).toMatch(/CROSS-CHAIN CPU MINE/);
      expect(text).not.toMatch(/137 ETH recovered/i);
    });
  });
});
