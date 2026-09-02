import { describe, expect, it } from "vitest";
import {
  attemptBlockRewardSubmit,
  compareWormholeHash,
  mockBtcGenesisHeader,
  mockEthHeader,
  wormholeBlockHashReport,
  wormholeHashMainnetBlock,
} from "./wormholeBlockHash";
import { engineerWormhole } from "./wormholeEngineering";

describe("wormholeEngineering", () => {
  it("engineerWormhole runs pipeline on header bytes", () => {
    const header = new TextEncoder().encode("test-block-header");
    const result = engineerWormhole(header);
    expect(result.kind).toBe("wormhole-engineering");
    expect(result.merkabaDigestHex).toHaveLength(64);
    expect(result.attestationRoot).toHaveLength(64);
    expect(result.traversal.solved).toBe(true);
    expect(result.unityHolds).toBe(true);
    expect(result.rails.length).toBeGreaterThan(0);
  });

  it("is reproducible for same header", () => {
    const header = new TextEncoder().encode("deterministic-header");
    const a = engineerWormhole(header);
    const b = engineerWormhole(header);
    expect(a.merkabaDigestHex).toBe(b.merkabaDigestHex);
    expect(a.attestationRoot).toBe(b.attestationRoot);
  });
});

describe("wormholeBlockHash", () => {
  it("compareWormholeHash matches BTC genesis block hash via Merkaba", () => {
    const header = mockBtcGenesisHeader();
    const comparison = compareWormholeHash(header);
    expect(comparison.hashesMatch).toBe(true);
    expect(comparison.engineering.solved).toBe(true);
  });

  it("compareWormholeHash does not match ETH keccak hash (expected)", () => {
    const header = mockEthHeader("deadbeef".padEnd(64, "0"));
    const comparison = compareWormholeHash(header);
    expect(comparison.hashesMatch).toBe(false);
    expect(comparison.matchNote).toMatch(/keccak256|attestation-only/i);
  });

  it("attemptBlockRewardSubmit fail-closed for ETH (PoS)", () => {
    const header = mockEthHeader();
    const comparison = compareWormholeHash(header);
    const reward = attemptBlockRewardSubmit({ header, comparison, live: false });
    expect(reward.verdict).toBe("NO_REWARD_PATH");
    expect(reward.submitted).toBe(false);
    expect(reward.rewardClaimed).toBe(false);
    expect(reward.blockers.some((b) => /PoS/i.test(b))).toBe(true);
  });

  it("attemptBlockRewardSubmit fail-closed for BTC — already mined, no re-submit", () => {
    const header = mockBtcGenesisHeader();
    const comparison = compareWormholeHash(header);
    const reward = attemptBlockRewardSubmit({ header, comparison, live: false });
    expect(reward.verdict).toBe("ALREADY_MINED");
    expect(reward.alreadyMined).toBe(true);
    expect(reward.submitted).toBe(false);
    expect(reward.rewardClaimed).toBe(false);
  });

  it("attemptBlockRewardSubmit stays fail-closed even in live mode for BTC", () => {
    const header = mockBtcGenesisHeader();
    const comparison = compareWormholeHash(header);
    const reward = attemptBlockRewardSubmit({ header, comparison, live: true });
    expect(reward.rewardClaimed).toBe(false);
    expect(reward.submitted).toBe(false);
    expect(reward.verdict).toBe("ALREADY_MINED");
  });

  it("wormholeHashMainnetBlock runs with mock headers", async () => {
    const report = await wormholeHashMainnetBlock({
      mockEthHeader: mockEthHeader(),
      mockBtcHeader: mockBtcGenesisHeader(),
    });
    expect(report.kind).toBe("wormhole-block-hash");
    expect(report.mode).toBe("dry-run");
    expect(report.eth.fetched).not.toBeNull();
    expect(report.btc.fetched).not.toBeNull();
    expect(report.eth.reward?.verdict).toBe("NO_REWARD_PATH");
    expect(report.btc.reward?.verdict).toBe("ALREADY_MINED");
    expect(report.summary).toMatch(/ETH|BTC/);
  });

  it("wormholeBlockHashReport builds honest summary", () => {
    const header = mockBtcGenesisHeader();
    const comparison = compareWormholeHash(header);
    const report = wormholeBlockHashReport({
      mode: "dry-run",
      eth: { fetched: null, comparison: null, reward: null },
      btc: {
        fetched: header,
        comparison,
        reward: attemptBlockRewardSubmit({ header, comparison }),
      },
    });
    expect(report.rails.length).toBeGreaterThan(0);
    expect(report.summary).toMatch(/BTC/);
  });
});
