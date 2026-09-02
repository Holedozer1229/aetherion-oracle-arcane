import { describe, expect, it } from "vitest";
import {
  AUTO_MINE_HONESTY,
  buildMineTargets,
  runAutoMineDiscovery,
  runAutoMineIteration,
  selectBestTarget,
  wormholeBlockCandidate,
  mineTetraIteration,
} from "./autoMineDiscovery";

describe("autoMineDiscovery", () => {
  it("marks BTC and ETH mainnet as FAIL_CLOSED", () => {
    const targets = buildMineTargets({ walletPresent: false });
    const btc = targets.find((t) => t.id === "bitcoin-mainnet");
    const eth = targets.find((t) => t.id === "ethereum-mainnet-pos");
    expect(btc?.verdict).toBe("FAIL_CLOSED");
    expect(btc?.mineable).toBe(false);
    expect(eth?.verdict).toBe("FAIL_CLOSED");
    expect(eth?.mineable).toBe(false);
  });

  it("selects Tetra-PoW as best viable target", () => {
    const targets = buildMineTargets({ walletPresent: true });
    const best = selectBestTarget(targets);
    expect(best?.id).toMatch(/tetra/);
    expect(best?.verdict).not.toBe("FAIL_CLOSED");
  });

  it("wormhole candidate does not bypass difficulty", () => {
    const c = wormholeBlockCandidate("test-seed", 20);
    expect(c.note).toContain("difficulty gate unchanged");
    expect(typeof c.meetsTetraDifficulty).toBe("boolean");
  });

  it("dry-run iteration does not mine", () => {
    const result = runAutoMineIteration({ live: false, walletPresent: true });
    expect(result.mode).toBe("dry-run");
    expect(result.mined).toBe(false);
    expect(result.tetraBlock).toBeNull();
  });

  it("live iteration mines Tetra-PoW locally", () => {
    const result = runAutoMineIteration({ live: true, walletPresent: true });
    expect(result.mined).toBe(true);
    expect(result.tetraBlock).not.toBeNull();
    expect(result.tetraBlock!.height).toBeGreaterThanOrEqual(1);
  });

  it("proof ledger is never spendable in discovery", () => {
    const d = runAutoMineDiscovery({});
    expect(d.proofLedger.spendable).toBe(false);
    expect(d.honesty).toBe(AUTO_MINE_HONESTY);
  });

  it("mineTetraIteration produces valid block", () => {
    const { block, view } = mineTetraIteration(null, "test-miner", 100_000);
    expect(block.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(view.height).toBeGreaterThanOrEqual(1);
  });
});
