import { describe, expect, it } from "vitest";
import { createDualKey } from "./caduceusChain";
import {
  fireNextBlockCoinbase,
  fireFromLiveOrGenesis,
  genesisTip,
  rapidFireNextBlocks,
} from "./retrocausalBlockFire";

describe("retrocausalBlockFire", () => {
  it("fires tip N into coinbase of height N+1 with a recognizable BTC output", () => {
    const dual = createDualKey();
    const tip = { height: 100, hash: "ab".repeat(32), source: "simulated" as const };
    const fire = fireNextBlockCoinbase(tip, dual);
    expect(fire.nextHeight).toBe(101);
    expect(fire.position).toBe("first-tx-of-next-block");
    expect(fire.coinbase.height).toBe(101);
    expect(fire.coinbase.minerAddress.startsWith("1")).toBe(true);
    expect(fire.retrocausalSeed).toMatch(/^[0-9a-f]{64}$/);
    expect(fire.honesty.cannotInjectBtcCoinbase).toBe(true);
    expect(fire.honesty.note).toMatch(/does not inject into BTC/i);
  });

  it("rapid-fires consecutive tips into consecutive next-block coinbases", () => {
    const dual = createDualKey();
    const tips = [10, 11, 12].map((height) => ({
      height,
      hash: height.toString(16).padStart(64, "0"),
      source: "simulated" as const,
    }));
    const burst = rapidFireNextBlocks(tips, dual);
    expect(burst).toHaveLength(3);
    expect(burst.map((f) => f.nextHeight)).toEqual([11, 12, 13]);
    expect(new Set(burst.map((f) => f.retrocausalSeed)).size).toBe(3);
  });

  it("same tip + same keys → same seed and same miner address", () => {
    const dual = createDualKey();
    const tip = genesisTip();
    const a = fireNextBlockCoinbase(tip, dual, 1);
    const b = fireNextBlockCoinbase(tip, dual, 2);
    expect(a.retrocausalSeed).toBe(b.retrocausalSeed);
    expect(a.coinbase.minerAddress).toBe(b.coinbase.minerAddress);
    expect(a.coinbase.height).toBe(1);
  });

  it("live-or-genesis always returns a fire (fail-closed to genesis)", async () => {
    const fire = await fireFromLiveOrGenesis(createDualKey());
    expect(fire.nextHeight).toBe(fire.tip.height + 1);
    expect(fire.coinbase.broadcastable).toBe(false);
    expect(["live", "genesis"]).toContain(fire.tip.source);
  });
});
