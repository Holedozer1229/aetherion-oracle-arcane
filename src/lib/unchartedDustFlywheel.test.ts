import { describe, expect, it } from "vitest";
import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI, engineSelfFundPerDay, parseWei, weiToEth } from "./engineSelfFund";
import { SKYNT_PORTFOLIO, SOLANA_DERIVED_EVM, SOLANA_DEPLOY_WALLET } from "./vacuumWatch";
import {
  FLYWHEEL_BERTH,
  FLYWHEEL_GAS,
  GAS_TANK_BPS,
  UNCHARTED_CHAINS,
  applyFlywheelGates,
  buildUnchartedFlywheel,
  composeExtractableNet,
  defaultGhostGalleonPayloads,
  evaluateFlywheelExtractable,
  foldChartedVacuumFindings,
  isSweepBroadcastEnabled,
  scanEntryPointAndPaymaster,
  scanOriginatedPayloads,
  scanUnchartedNatives,
  scanUnchartedTokens,
  splitGasTankAndBerth,
  tokenWeiEquiv,
  type ChainSnapshot,
  type OriginatedPayload,
} from "./unchartedDustFlywheel";

const STRANGER = "0x2222222222222222222222222222222222222222";
const CHEAP_GAS = 45_000_000n; // 0.045 gwei

function snap(partial: Partial<ChainSnapshot> & Pick<ChainSnapshot, "chain">): ChainSnapshot {
  return {
    weiPerGas: CHEAP_GAS,
    rpcOk: true,
    natives: [],
    tokens: [],
    entryPointDeposits: [],
    messengerCredits: [],
    ...partial,
  };
}

describe("uncharted chain atlas", () => {
  it("lists L2s the vacuum never inventoried plus cheap public RPCs", () => {
    const ids = UNCHARTED_CHAINS.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining(["base", "optimism", "arbitrum", "scroll", "linea", "polygon", "blast", "mode", "zksync"]),
    );
    expect(UNCHARTED_CHAINS.find((c) => c.id === "base")?.vacuumListsNative).toBe(false);
    expect(UNCHARTED_CHAINS.find((c) => c.id === "ethereum")?.vacuumListsNative).toBe(true);
    expect(UNCHARTED_CHAINS.find((c) => c.id === "polygon")?.ethNative).toBe(false);
    expect(FLYWHEEL_BERTH).toMatch(/^0xc1FDAd/i);
    expect(GAS_TANK_BPS).toBe(1_500);
  });
});

describe("gas tank + berth split", () => {
  it("keeps 15% as L1 gas and docks 85% at the CREATE2 berth", () => {
    const pile = parseWei(LAST_VACUUM_NET_WEI);
    const split = splitGasTankAndBerth(pile);
    expect(split.gasTankBps).toBe(1_500);
    expect(split.tankWei + split.berthWei).toBe(pile);
    expect(split.tankWei).toBe((pile * 1500n) / 10000n);
    expect(split.destination).toBe(FLYWHEEL_BERTH);
    expect(split.wrapTo).toBe("WETH");
    expect(split.tankUsd + split.berthUsd).toBeCloseTo(weiToEth(pile) * ETH_USD_ORACLE, 8);
  });

  it("does not mint value from an empty well", () => {
    const z = splitGasTankAndBerth(0n);
    expect(z.tankWei).toBe(0n);
    expect(z.berthWei).toBe(0n);
    expect(z.tankUsd).toBe(0);
  });
});

describe("honest stock vs hypothetical flow", () => {
  it("prices the last dry-run at $17.81 once and $0/day after sweep", () => {
    const report = buildUnchartedFlywheel({
      findings: [],
      chartedVacuumNetWei: LAST_VACUUM_NET_WEI,
      dryRunCycles: 12,
    });
    expect(ETH_USD_ORACLE).toBe(2500);
    expect(report.usdPerDryRun).toBe(17.81);
    expect(report.stock).toBe(true);
    expect(report.honest.usdPerDayAfterSweep).toBe(0);
    expect(report.honest.nature).toBe("one-shot-stock");
    expect(report.selfFund.sameWell).toBe(true);
    expect(report.selfFund.dryRunCyclesObserved).toBe(12);
    expect(report.selfFund.usdPerDryRun).toBe(17.81);
    expect(report.hypotheticalIfRecurring.labeled).toBe("hypothetical");
    expect(report.ghostGalleonExcludedEth).toBe(CANONICAL_BOOTY_ETH);
    expect(report.extractableWei).toBe(LAST_VACUUM_NET_WEI);
  });

  it("does not multiply 0.00712 × N cycles as real profit", () => {
    const once = buildUnchartedFlywheel({ findings: [], chartedVacuumNetWei: LAST_VACUUM_NET_WEI, dryRunCycles: 1 });
    const many = buildUnchartedFlywheel({ findings: [], chartedVacuumNetWei: LAST_VACUUM_NET_WEI, dryRunCycles: 9 });
    expect(many.usdPerDryRun).toBe(once.usdPerDryRun);
    expect(many.extractableWei).toBe(once.extractableWei);
    expect(many.split.berthWei).toBe(once.split.berthWei);
    expect(many.selfFund.scale.transfersFunded).toBe(once.selfFund.scale.transfersFunded);
  });
});

describe("uncharted L2 natives", () => {
  it("plans a sweep when Base leftover beats live fee", () => {
    const findings = scanUnchartedNatives([
      snap({
        chain: "base",
        natives: [{ address: SKYNT_PORTFOLIO, wei: 10n ** 16n }],
      }),
    ]);
    expect(findings[0].action).toBe("sweep_own");
    expect(findings[0].extractable).toBe(true);
    expect(findings[0].charted).toBe(false);
    expect(findings[0].surface).toBe("l2_native");
  });

  it("does not double-count L1/zkSync natives the vacuum already lists", () => {
    const findings = scanUnchartedNatives([
      snap({
        chain: "ethereum",
        natives: [{ address: SKYNT_PORTFOLIO, wei: parseWei(LAST_VACUUM_NET_WEI) }],
      }),
    ]);
    expect(findings[0].charted).toBe(true);
    expect(findings[0].action).toBe("inventory_only");
    expect(findings[0].extractable).toBe(false);
    const composed = composeExtractableNet({
      chartedVacuumNetWei: LAST_VACUUM_NET_WEI,
      findings,
    });
    expect(composed.unchartedWei).toBe(0n);
    expect(composed.extractableWei).toBe(parseWei(LAST_VACUUM_NET_WEI));
  });

  it("refuses stranger L2 natives and inventories Polygon MATIC without an ETH price", () => {
    const findings = scanUnchartedNatives([
      snap({ chain: "base", natives: [{ address: STRANGER, wei: 10n ** 18n }] }),
      snap({ chain: "polygon", natives: [{ address: SKYNT_PORTFOLIO, wei: 10n ** 18n }] }),
    ]);
    expect(findings.find((f) => f.from === STRANGER)?.blocker).toBe("stranger_wallet_refused");
    const matic = findings.find((f) => f.chain === "polygon");
    expect(matic?.action).toBe("inventory_only");
    expect(matic?.extractable).toBe(false);
    expect(matic?.blocker).toBe("no_honest_eth_price_for_matic");
    expect(evaluateFlywheelExtractable(findings).unchartedWei).toBe(0n);
  });
});

describe("WETH unwrap + stables", () => {
  it("unwraps own-address WETH dust when it beats unwrap gas", () => {
    const findings = scanUnchartedTokens([
      snap({
        chain: "base",
        tokens: [
          {
            address: SKYNT_PORTFOLIO,
            token: "0x4200000000000000000000000000000000000006",
            symbol: "WETH",
            amount: 10n ** 16n,
            decimals: 18,
          },
        ],
      }),
    ]);
    expect(findings[0].surface).toBe("weth_unwrap");
    expect(findings[0].action).toBe("unwrap");
    expect(findings[0].extractable).toBe(true);
    expect(tokenWeiEquiv(10n ** 16n, 18, 10n ** 18n)).toBe(10n ** 16n);
  });

  it("does not double-count L1 USDC the vacuum forgotten_send already priced", () => {
    const findings = scanUnchartedTokens([
      snap({
        chain: "ethereum",
        tokens: [
          {
            address: SKYNT_PORTFOLIO,
            token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
            symbol: "USDC",
            amount: 811_840n,
            decimals: 6,
          },
        ],
      }),
    ]);
    expect(findings[0].charted).toBe(true);
    expect(findings[0].extractable).toBe(false);
    const composed = composeExtractableNet({
      chartedVacuumNetWei: LAST_VACUUM_NET_WEI,
      findings,
    });
    expect(composed.unchartedWei).toBe(0n);
    expect(composed.extractableWei).toBe(parseWei(LAST_VACUUM_NET_WEI));
  });

  it("prices Base USDC via the in-repo ETH/USD oracle", () => {
    const findings = scanUnchartedTokens([
      snap({
        chain: "base",
        tokens: [
          {
            address: SKYNT_PORTFOLIO,
            token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
            symbol: "USDC",
            amount: 1_000_000n,
            decimals: 6,
          },
        ],
      }),
    ]);
    expect(findings[0].action).toBe("sweep_own");
    expect(findings[0].extractable).toBe(true);
    expect(findings[0].weiEquiv).toBeGreaterThan(0n);
  });
});

describe("ERC-4337 + paymaster + messenger", () => {
  it("sweeps own EntryPoint deposit above withdraw gas and inventories stake", () => {
    const findings = scanEntryPointAndPaymaster([
      snap({
        chain: "ethereum",
        entryPointDeposits: [
          {
            address: SKYNT_PORTFOLIO,
            entryPoint: "0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789",
            version: "v0.6",
            depositWei: 10n ** 16n,
            stakeWei: 10n ** 17n,
          },
        ],
      }),
    ]);
    const deposit = findings.find((f) => f.surface === "entrypoint_deposit");
    const stake = findings.find((f) => f.surface === "paymaster_deposit");
    expect(deposit?.action).toBe("sweep_own");
    expect(deposit?.extractable).toBe(true);
    expect(stake?.action).toBe("inventory_only");
    expect(stake?.extractable).toBe(false);
    expect(stake?.blocker).toBe("paymaster_stake_needs_unstake_delay");
  });

  it("never invents a messenger claim without proof", () => {
    const findings = scanEntryPointAndPaymaster([
      snap({
        chain: "optimism",
        messengerCredits: [
          {
            address: SKYNT_PORTFOLIO,
            contract: "0x25ace71c97B33Cc4729CF772ae268934F7ab5fA1",
            wei: 10n ** 18n,
            proofReady: false,
          },
        ],
      }),
    ]);
    expect(findings[0].action).toBe("inventory_only");
    expect(findings[0].extractable).toBe(false);
    expect(findings[0].blocker).toBe("messenger_eth_needs_proof");
    expect(evaluateFlywheelExtractable(findings).unchartedWei).toBe(0n);
  });
});

describe("originated bridge payloads", () => {
  it("inventories Wormhole/CCTP/LayerZero we originated and excludes 137 ETH", () => {
    const records: OriginatedPayload[] = [
      ...defaultGhostGalleonPayloads(),
      {
        protocol: "wormhole",
        originatedBy: SKYNT_PORTFOLIO,
        amountWei: 10n ** 16n,
        proofAvailable: false,
        spendable: true,
        note: "Unclaimed own VAA — no proof on disk",
      },
    ];
    const findings = scanOriginatedPayloads(records);
    expect(findings.every((f) => f.action === "inventory_only")).toBe(true);
    expect(findings.every((f) => f.extractable === false)).toBe(true);
    expect(findings.some((f) => f.blocker === "ghost_galleon_ledger_only")).toBe(true);
    expect(findings.some((f) => f.blocker === "unclaimed_payload_needs_proof")).toBe(true);
    expect(evaluateFlywheelExtractable(findings).unchartedWei).toBe(0n);
    expect(CANONICAL_BOOTY_ETH).toBeGreaterThan(100);
  });

  it("refuses payloads originated by a stranger", () => {
    const findings = scanOriginatedPayloads([
      {
        protocol: "cctp",
        originatedBy: STRANGER,
        amountWei: 10n ** 18n,
        proofAvailable: true,
        spendable: true,
      },
    ]);
    expect(findings[0].blocker).toBe("stranger_wallet_refused");
  });
});

describe("fold-ins + gates", () => {
  it("folds Solana rent / Permit2 / failed-tx without counting inventory_only as extractable", () => {
    const folded = foldChartedVacuumFindings([
      {
        id: "l2-unclaimed-vault",
        scanner: "l2_bridge",
        chain: "ethereum",
        from: TREASURE_VAULT,
        to: TREASURE_VAULT,
        role: "treasure_vault",
        amountAtomic: 10n ** 18n,
        feeAtomic: 1n,
        netAtomic: 10n ** 18n,
        unit: "wei",
        action: "inventory_only",
        executable: false,
        profitable: false,
        blocker: "unclaimed_withdrawal_needs_merkle_proof",
        detail: "Unclaimed zkSync withdrawal inventory",
      },
    ]);
    expect(folded[0].extractable).toBe(false);
    expect(folded[0].charted).toBe(true);
    expect(evaluateFlywheelExtractable(folded).unchartedWei).toBe(0n);
  });

  it("dry-run never marks sweeps executable; live fail-closes without the owning key", () => {
    expect(isSweepBroadcastEnabled({})).toBe(false);
    expect(isSweepBroadcastEnabled({ VACUUM_LIVE: "1" })).toBe(true);
    expect(isSweepBroadcastEnabled({ VACUUM_SWEEP: "1" })).toBe(true);
    const raw = scanUnchartedNatives([
      snap({ chain: "base", natives: [{ address: SKYNT_PORTFOLIO, wei: 10n ** 16n }] }),
    ]);
    const dry = applyFlywheelGates(raw, { live: false, revoke: false, signerAddress: SKYNT_PORTFOLIO });
    expect(dry.every((f) => f.executable === false)).toBe(true);
    const wrongKey = applyFlywheelGates(raw, {
      live: true,
      revoke: false,
      signerAddress: SOLANA_DERIVED_EVM,
    });
    expect(wrongKey[0].executable).toBe(false);
    expect(wrongKey[0].blocker).toBe("signer_does_not_own_source");
  });

  it("does not invent a Solana deploy wallet as an EVM stranger", () => {
    expect(SOLANA_DEPLOY_WALLET.startsWith("ES")).toBe(true);
  });
});

describe("engineSelfFundPerDay reuse", () => {
  it("funds the same ops scale from the composed pile, not × cycles", () => {
    const findings = scanUnchartedNatives([
      snap({ chain: "blast", natives: [{ address: SKYNT_PORTFOLIO, wei: 2n * 10n ** 15n }] }),
    ]);
    const report = buildUnchartedFlywheel({
      findings,
      chartedVacuumNetWei: LAST_VACUUM_NET_WEI,
      l1WeiPerGas: CHEAP_GAS,
      zkWeiPerGas: CHEAP_GAS,
      gasSource: "live",
    });
    const expected = engineSelfFundPerDay({
      netWei: report.extractableWei,
      l1WeiPerGas: CHEAP_GAS,
      zkWeiPerGas: CHEAP_GAS,
    });
    expect(report.selfFund.scale.transfersFunded).toBe(expected.scale.transfersFunded);
    expect(report.unchartedExtractableEth).toBeGreaterThan(0);
    expect(Number(report.split.tankWei) + Number(report.split.berthWei)).toBe(Number(report.extractableWei));
    expect(FLYWHEEL_GAS.unwrapWeth).toBe(45_000n);
  });
});
