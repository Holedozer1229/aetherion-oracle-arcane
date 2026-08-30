import { describe, expect, it } from "vitest";
import { buildGenesis, draftNextBlock, mineBlock } from "./tetraPow";
import { adoptLongerChain, appendMinedBlock } from "./tetraPowNet";

describe("tetraPowNet", () => {
  it("adopts a longer valid chain and rejects junk", () => {
    const a = buildGenesis(8);
    const b = mineBlock(draftNextBlock(a, "peer"));
    expect(adoptLongerChain([a], [a, b])).toEqual([a, b]);
    expect(adoptLongerChain([a, b], [a])).toEqual([a, b]);
    expect(adoptLongerChain([a], [{ ...a, hash: "ff" }])).toEqual([a]);
  });

  it("appends only a verified child", () => {
    const genesis = buildGenesis(8);
    const ok = mineBlock(draftNextBlock(genesis, "browser"));
    expect(appendMinedBlock([genesis], ok)).toEqual([genesis, ok]);
    expect(appendMinedBlock([genesis], { ...ok, height: 9 })).toEqual([genesis]);
  });
});
