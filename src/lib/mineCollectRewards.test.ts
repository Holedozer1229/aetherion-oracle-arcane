import { describe, expect, it } from "vitest";
import { loadProjectEnv, isLiveFlag } from "./loadProjectEnv";
import {
  aggregateTotals,
  buildMineCollectReport,
  resolveMineCollectVerdict,
  MINE_COLLECT_HONESTY,
  type CollectionRailResult,
  type NetworkRewardRow,
} from "./mineCollectRewards";

describe("loadProjectEnv", () => {
  it("parses KEY=VALUE lines without overriding existing env", () => {
    const prev = process.env.VITEST_LOAD_ENV_TEST;
    process.env.VITEST_LOAD_ENV_TEST = "from-shell";
    const loaded = loadProjectEnv("/workspace");
    expect(process.env.VITEST_LOAD_ENV_TEST).toBe("from-shell");
    if (prev == null) delete process.env.VITEST_LOAD_ENV_TEST;
    else process.env.VITEST_LOAD_ENV_TEST = prev;
    expect(typeof loaded).toBe("object");
  });

  it("detects live flags", () => {
    expect(isLiveFlag({ MINE_COLLECT_LIVE: "1" }, "MINE_COLLECT_LIVE")).toBe(true);
    expect(isLiveFlag({ MINE_COLLECT_LIVE: "0" }, "MINE_COLLECT_LIVE")).toBe(false);
  });
});

describe("mineCollectRewards", () => {
  const ledgerNetwork: NetworkRewardRow = {
    networkId: "tetra-pow-excal",
    name: "Tetra-PoW EXCAL",
    token: "EXCAL",
    minedAmount: 50,
    minedLabel: "50 EXCAL (ledger block)",
    collectedAmount: 0,
    collectedLabel: "0 EXCAL on L1",
    txHash: null,
    verdict: "MINED_LEDGER",
    honesty: "Local CPU mine",
  };

  const btcNoFind: NetworkRewardRow = {
    networkId: "bitcoin-mainnet",
    name: "Bitcoin",
    token: "BTC",
    minedAmount: 0,
    minedLabel: "0 BTC",
    collectedAmount: 0,
    collectedLabel: "0 BTC",
    txHash: null,
    verdict: "NO_FIND",
    honesty: "NO_FIND expected",
  };

  it("aggregates totals without counting ledger as collected ETH", () => {
    const collection: CollectionRailResult[] = [
      {
        rail: "vacuum-dust-once",
        attempted: true,
        collectedEth: 0,
        collectedSol: 0,
        txHashes: [],
        verdict: "PROBE_ONLY",
        detail: "dry-run",
      },
    ];
    const totals = aggregateTotals([ledgerNetwork, btcNoFind], collection);
    expect(totals.excalMined).toBe(50);
    expect(totals.realEthCollected).toBe(0);
    expect(totals.txHashes).toEqual([]);
  });

  it("resolves COLLECTED when tx hashes present", () => {
    const collection: CollectionRailResult[] = [
      {
        rail: "vacuum-dust-once",
        attempted: true,
        collectedEth: 0,
        collectedSol: 0,
        txHashes: ["0xabc"],
        verdict: "COLLECTED",
        detail: "sweep",
      },
    ];
    const totals = aggregateTotals([ledgerNetwork], collection);
    expect(resolveMineCollectVerdict(totals, [ledgerNetwork])).toBe("COLLECTED");
  });

  it("resolves MINED_ONLY for ledger finds without txs", () => {
    const totals = aggregateTotals([ledgerNetwork, btcNoFind], []);
    expect(resolveMineCollectVerdict(totals, [ledgerNetwork, btcNoFind])).toBe("MINED_ONLY");
  });

  it("builds report excluding 137 ETH from collected totals", () => {
    const report = buildMineCollectReport({
      mode: "dry-run",
      networks: [ledgerNetwork, btcNoFind],
      collection: [],
      operator: {
        address: "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6",
        l1Eth: 0,
        keySource: null,
        fundedForGas: false,
      },
      vault: {
        address: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        activeAddress: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        legacyAddress: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        l1Eth: 0.004,
        activeL1Eth: 0,
        zkEth: 6664,
        canonicalBootyEth: 137.190325,
        spendableCanonical: false,
      },
      blockers: ["Operator 0 ETH"],
    });
    expect(report.kind).toBe("mine-collect-rewards");
    expect(report.verdict).toBe("MINED_ONLY");
    expect(report.honesty.proofLedger137ExcludedFromCollected).toBe(true);
    expect(report.totals.realEthCollected).toBe(0);
    expect(report.honesty.note).toBe(MINE_COLLECT_HONESTY);
    expect(report.metamaskUiNote).toContain("MetaMask");
  });

  it("trace-ready report includes per-network verdicts", () => {
    const report = buildMineCollectReport({
      mode: "live",
      networks: [ledgerNetwork],
      collection: [
        {
          rail: "zksync-vault-withdraw",
          attempted: true,
          collectedEth: 0,
          collectedSol: 0,
          txHashes: [],
          verdict: "FAIL_CLOSED",
          detail: "no vault key",
        },
      ],
      operator: { address: null, l1Eth: 0, keySource: null, fundedForGas: false },
      vault: {
        address: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        activeAddress: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        legacyAddress: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
        l1Eth: 0,
        activeL1Eth: 0,
        zkEth: 1,
        canonicalBootyEth: 137.190325,
        spendableCanonical: false,
      },
      blockers: ["Vault key absent"],
    });
    expect(report.verdict).toBe("MINED_ONLY");
    expect(report.phases.mining.found).toBe(1);
  });
});
