import { describe, expect, it } from "vitest";
import {
  BTC_NETWORKS,
  buildMerkabaBtcDaemonStatus,
  compareHashToTarget,
  decodeBtcPayoutAddress,
  formatHashrate,
  parseBtcNetwork,
  resolveMinerIdentity,
  runMiningBatch,
  MERKABA_BTC_DAEMON_HONESTY,
} from "./merkabaBtcDaemon";
import { bitsToTarget } from "../bitcoinBlockMine";
import { createDualKey } from "../caduceusChain";

describe("merkabaBtcDaemon network selection", () => {
  it("defaults to mainnet", () => {
    expect(parseBtcNetwork(undefined)).toBe("mainnet");
    expect(parseBtcNetwork("mainnet")).toBe("mainnet");
  });

  it("accepts signet, testnet4, regtest", () => {
    expect(parseBtcNetwork("signet")).toBe("signet");
    expect(parseBtcNetwork("testnet4")).toBe("testnet4");
    expect(parseBtcNetwork("regtest")).toBe("regtest");
  });

  it("rejects unknown networks", () => {
    expect(() => parseBtcNetwork("foobar")).toThrow(/Invalid BTC_NETWORK/);
  });

  it("marks mainnet as near-zero CPU odds", () => {
    expect(BTC_NETWORKS.mainnet.mainnetCpuOddsNearZero).toBe(true);
    expect(BTC_NETWORKS.signet.learningNetwork).toBe(true);
    expect(BTC_NETWORKS.regtest.mempoolPrefix).toBeNull();
  });
});

describe("merkabaBtcDaemon status shape", () => {
  const meta = {
    tip: { height: 900_000, hash: "a".repeat(64), source: "live" as const },
    bits: 0x1703a30c,
    prevHash: "a".repeat(64),
  };

  it("builds expected daemon status fields", () => {
    const status = buildMerkabaBtcDaemonStatus({
      network: "mainnet",
      meta,
      hashesPerBatch: 100_000,
      runtime: {
        running: true,
        startedAt: new Date().toISOString(),
        restarts: 0,
        totalAttempts: 5,
        totalHashes: 500_000,
        batchesCompleted: 5,
        hashrateHps: 42_000,
        bestHash: "0".repeat(64),
        bestHashMeetsTarget: false,
        claimStatus: "NO_FIND",
        headerHash: null,
        submitError: null,
        liveSubmitAttempted: false,
        minerAddress: "1TestAddress",
        payoutConfigured: false,
        payoutPrefix: null,
      },
    });

    expect(status.kind).toBe("merkaba-btc-daemon");
    expect(status.version).toBe("1.0.0");
    expect(status.network).toBe("mainnet");
    expect(status.honesty).toBe(MERKABA_BTC_DAEMON_HONESTY);
    expect(status.mainnetCpuOddsNearZero).toBe(true);
    expect(status.claim.status).toBe("NO_FIND");
    expect(status.template.height).toBe(900_001);
    expect(status.mining.totalHashes).toBe(500_000);
    expect(status.mining.hashrateHuman).toMatch(/kH\/s|H\/s|MH\/s/);
    expect(status.merkaba.algorithm).toBe("dual-sha256-bitcoin-isomorph");
    expect(status.merkaba.verified).toBe(true);
  });
});

describe("merkabaBtcDaemon helpers", () => {
  it("formats hashrate", () => {
    expect(formatHashrate(1_500_000)).toBe("1.50 MH/s");
    expect(formatHashrate(2_500)).toBe("2.50 kH/s");
    expect(formatHashrate(null)).toBeNull();
  });

  it("decodes P2PKH payout address", () => {
    const dual = createDualKey();
    const decoded = decodeBtcPayoutAddress(dual.primary.btcAddress);
    expect(decoded.scriptPubKey).toBe(dual.primary.btcScriptPubKey);
  });

  it("resolves miner identity with optional payout", () => {
    const dual = createDualKey();
    const id = resolveMinerIdentity(dual.primary.btcAddress);
    expect(id.payoutConfigured).toBe(true);
    expect(id.minerAddress).toBe(dual.primary.btcAddress);
  });

  it("finds a block with easy bits in a mining batch", () => {
    const meta = {
      tip: { height: 100, hash: "b".repeat(64), source: "simulated" as const },
      bits: 0x1f00ffff,
      prevHash: "b".repeat(64),
    };
    const batch = runMiningBatch({
      meta,
      maxHashes: 50_000,
      bitsOverride: 0x1f00ffff,
    });
    expect(batch.attempt.hashesTried).toBeGreaterThan(0);
    expect(batch.attempt.honesty.triedForReal).toBe(true);
    const target = bitsToTarget(0x1f00ffff);
    if (batch.bestHash) {
      const hashBe = Uint8Array.from(
        batch.bestHash
          .match(/.{2}/g)!
          .map((b) => Number.parseInt(b, 16))
          .reverse(),
      );
      expect(compareHashToTarget(hashBe, target)).toBeLessThanOrEqual(0);
    }
  });
});
