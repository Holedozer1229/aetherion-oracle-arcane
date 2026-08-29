import { describe, expect, it } from "vitest";
import {
  BITCOIN_GENESIS_ADDRESS,
} from "./skyntProvenance";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  BTC_ATTESTATION_TAPROOT,
  ENGINE_GAS,
  SKYNT_PORTFOLIO,
  buildDustVacuumStatus,
  btcSweepFeeSats,
  canonicalBootyWei,
  documentedAddresses,
  evaluateProfitTest,
  evmTransferCostWei,
  formatAtomic,
  isAllowedEvmSweepDest,
  isAllowedEvmSweepSource,
  isBitcoinGenesisAddress,
  parseBalanceHex,
  planBtcSweep,
  planEvmSweep,
  planSolSweep,
  signerOwnsLot,
  solDeployCostWeiEquiv,
  verdictFromNet,
  weiToEthNumber,
  type DustLot,
  type GasQuotes,
} from "./dustVacuum";

const SIGNER = "0x1111111111111111111111111111111111111111";
const STRANGER = "0x2222222222222222222222222222222222222222";

const QUOTES: GasQuotes = {
  l1WeiPerGas: 2_000_000_000n, // 2 gwei
  zkWeiPerGas: 25_000_000n, // 0.025 gwei
  solanaFeeLamports: 5_000n,
  btcSatPerVbyte: 4n,
};

function lot(partial: Partial<DustLot> & Pick<DustLot, "id" | "chain" | "address" | "role">): DustLot {
  return {
    amountAtomic: 0n,
    unit: partial.chain === "bitcoin" ? "sat" : partial.chain === "solana" ? "lamport" : "wei",
    sweepable: true,
    ...partial,
  };
}

describe("dustVacuum allowlist", () => {
  it("locks documented vault + SKYNT constants", () => {
    expect(TREASURE_VAULT).toBe("0xc5a47c9adab637d1caa791cce193079d22c8cb20");
    expect(SKYNT_PORTFOLIO).toBe("0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A");
    expect(SKYNT_PORTFOLIO).toBe(SKYNT_SOURCE_WALLET);
    expect(isBitcoinGenesisAddress(BITCOIN_GENESIS_ADDRESS)).toBe(true);
    expect(BTC_ATTESTATION_TAPROOT.startsWith("bc1p")).toBe(true);
  });

  it("allows only vault, SKYNT, documented operator, and the live signer", () => {
    expect(isAllowedEvmSweepSource(TREASURE_VAULT)).toBe(true);
    expect(isAllowedEvmSweepSource(SKYNT_PORTFOLIO)).toBe(true);
    expect(isAllowedEvmSweepSource("0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6")).toBe(true);
    expect(isAllowedEvmSweepSource(SIGNER, SIGNER)).toBe(true);
    expect(isAllowedEvmSweepSource(STRANGER)).toBe(false);
    expect(isAllowedEvmSweepSource(STRANGER, SIGNER)).toBe(false);
    expect(isAllowedEvmSweepDest(TREASURE_VAULT)).toBe(true);
    expect(isAllowedEvmSweepDest(SIGNER, SIGNER)).toBe(true);
    expect(isAllowedEvmSweepDest(STRANGER, SIGNER)).toBe(false);
  });

  it("marks genesis coinbase unsweepable and taproot inventory-only until keyed", () => {
    const addrs = documentedAddresses();
    const genesis = addrs.find((a) => a.id === "btc-genesis");
    const taproot = addrs.find((a) => a.id === "btc-taproot");
    expect(genesis?.sweepable).toBe(false);
    expect(genesis?.address).toBe("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
    expect(taproot?.sweepable).toBe(true);
    expect(taproot?.reason).toMatch(/BTC key/i);
  });
});

describe("dustVacuum parsers never invent 137 ETH", () => {
  it("parseBalanceHex fails closed to 0n", () => {
    expect(parseBalanceHex(undefined)).toBe(0n);
    expect(parseBalanceHex(null)).toBe(0n);
    expect(parseBalanceHex("0x")).toBe(0n);
    expect(parseBalanceHex("not-hex")).toBe(0n);
    expect(parseBalanceHex("0x0")).toBe(0n);
  });

  it("canonical booty is a comparison constant, not a default balance", () => {
    expect(canonicalBootyWei()).toBe(137_190_325_000_000_000_000n);
    expect(weiToEthNumber(canonicalBootyWei())).toBeCloseTo(CANONICAL_BOOTY_ETH, 6);
    expect(parseBalanceHex("0x2710")).toBe(10000n);
  });
});

describe("dustVacuum planning", () => {
  it("refuses third-party EVM sources", () => {
    const step = planEvmSweep({
      lot: lot({
        id: "stranger",
        chain: "ethereum",
        address: STRANGER,
        role: "operator_signer",
        amountAtomic: 1_000_000_000_000_000n,
      }),
      gasPriceWei: QUOTES.l1WeiPerGas,
      gasLimit: ENGINE_GAS.l1Transfer,
      signer: SIGNER,
      signerOwnsSource: false,
    });
    expect(step.executable).toBe(false);
    expect(step.action).toBe("skip");
    expect(step.blocker).toMatch(/documented/);
  });

  it("plans SKYNT → vault consolidate when dust > fee", () => {
    const dust = 160_000_000_000_000n; // 0.00016 ETH
    const step = planEvmSweep({
      lot: lot({
        id: "skynt-l1",
        chain: "ethereum",
        address: SKYNT_PORTFOLIO,
        role: "skynt_portfolio",
        amountAtomic: dust,
      }),
      gasPriceWei: QUOTES.l1WeiPerGas,
      gasLimit: ENGINE_GAS.l1Transfer,
      signer: SKYNT_PORTFOLIO,
      signerOwnsSource: true,
      destMode: "vault",
    });
    expect(step.action).toBe("consolidate_to_vault");
    expect(step.to.toLowerCase()).toBe(TREASURE_VAULT.toLowerCase());
    expect(step.executable).toBe(true);
    expect(step.netAtomic).toBe(dust - evmTransferCostWei(QUOTES.l1WeiPerGas));
    expect(step.netAtomic > 0n).toBe(true);
  });

  it("blocks sweep when dust ≤ fee", () => {
    const dust = 10_000_000_000_000n; // 0.00001 ETH
    const step = planEvmSweep({
      lot: lot({
        id: "skynt-l1",
        chain: "ethereum",
        address: SKYNT_PORTFOLIO,
        role: "skynt_portfolio",
        amountAtomic: dust,
      }),
      gasPriceWei: 50_000_000_000n,
      gasLimit: ENGINE_GAS.l1Transfer,
      signer: SKYNT_PORTFOLIO,
      signerOwnsSource: true,
      destMode: "vault",
    });
    expect(step.executable).toBe(false);
    expect(step.netAtomic <= 0n).toBe(true);
    expect(step.blocker).toMatch(/≤ sweep fee/);
  });

  it("retains vault dust when destination is the vault", () => {
    const step = planEvmSweep({
      lot: lot({
        id: "vault-l1",
        chain: "ethereum",
        address: TREASURE_VAULT,
        role: "treasure_vault",
        amountAtomic: 160_000_000_000_000n,
      }),
      gasPriceWei: QUOTES.l1WeiPerGas,
      gasLimit: ENGINE_GAS.l1Transfer,
      destMode: "vault",
    });
    expect(step.action).toBe("retain");
    expect(step.executable).toBe(false);
    expect(step.feeAtomic).toBe(0n);
  });

  it("never plans a live sweep of Bitcoin genesis even with huge UTXOs", () => {
    const step = planBtcSweep({
      lot: lot({
        id: "btc-genesis",
        chain: "bitcoin",
        address: BITCOIN_GENESIS_ADDRESS,
        role: "btc_genesis_attestation",
        amountAtomic: 50_00000000n,
        unit: "sat",
        sweepable: false,
        skipReason: "Historic Bitcoin genesis coinbase — never sweep",
      }),
      utxoCount: 4000,
      satPerVbyte: 4n,
      hasBtcKey: true,
    });
    expect(step.executable).toBe(false);
    expect(step.action).toBe("inventory_only");
    expect(step.netAtomic).toBe(0n);
    expect(step.blocker).toMatch(/never sweep/i);
  });

  it("inventories attestation taproot but does not auto-broadcast", () => {
    const step = planBtcSweep({
      lot: lot({
        id: "btc-taproot",
        chain: "bitcoin",
        address: BTC_ATTESTATION_TAPROOT,
        role: "btc_taproot_attestation",
        amountAtomic: 12_000n,
        unit: "sat",
      }),
      utxoCount: 1,
      satPerVbyte: 4n,
      hasBtcKey: false,
    });
    expect(step.executable).toBe(false);
    expect(step.netAtomic).toBeGreaterThan(0n);
    expect(step.blocker).toMatch(/No BTC signer/);
  });

  it("retains Solana deploy leftover lamports", () => {
    const step = planSolSweep({
      lot: lot({
        id: "sol-deploy",
        chain: "solana",
        address: "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
        role: "solana_deploy",
        amountAtomic: 1_500_000n,
      }),
    });
    expect(step.action).toBe("retain");
    expect(step.executable).toBe(false);
    expect(step.netAtomic).toBe(1_500_000n);
  });
});

describe("dustVacuum profit test", () => {
  it("0.00016 ETH dust cannot fund 137 ETH or claim/deploy gas", () => {
    const dust = 160_000_000_000_000n;
    const lots: DustLot[] = [
      lot({
        id: "vault-l1",
        chain: "ethereum",
        address: TREASURE_VAULT,
        role: "treasure_vault",
        amountAtomic: dust,
      }),
      lot({
        id: "skynt-l1",
        chain: "ethereum",
        address: SKYNT_PORTFOLIO,
        role: "skynt_portfolio",
        amountAtomic: 0n,
      }),
      lot({
        id: "btc-genesis",
        chain: "bitcoin",
        address: BITCOIN_GENESIS_ADDRESS,
        role: "btc_genesis_attestation",
        amountAtomic: 68_0000_0000_0000n,
        unit: "sat",
        sweepable: false,
        skipReason: "Historic genesis — excluded",
      }),
    ];
    const steps = lots
      .filter((l) => l.chain === "ethereum")
      .map((l) =>
        planEvmSweep({
          lot: l,
          gasPriceWei: QUOTES.l1WeiPerGas,
          gasLimit: ENGINE_GAS.l1Transfer,
          destMode: "vault",
        }),
      );
    steps.push(
      planBtcSweep({
        lot: lots[2],
        utxoCount: 10,
        satPerVbyte: QUOTES.btcSatPerVbyte,
      }),
    );

    const profit = evaluateProfitTest({ lots, steps, quotes: QUOTES });
    expect(profit.canFundCanonicalBooty).toBe(false);
    expect(profit.canFundEngineGas).toBe(false);
    expect(profit.coverage.l1Deploy).toBe(false);
    expect(profit.coverage.solanaDeploy).toBe(false);
    expect(profit.sweepableWei).toBe(dust);
    expect(profit.unsweepableSats).toBeGreaterThan(0n);
    expect(profit.blockers.some((b) => b.includes("137.190325"))).toBe(true);
    expect(profit.verdict === "PROFITABLE" || profit.verdict === "BREAK-EVEN").toBe(true);
    expect(weiToEthNumber(profit.sweepableWei)).toBeCloseTo(0.00016, 8);
  });

  it("UNPROFITABLE when high gas makes vacuum lose money", () => {
    const dust = 160_000_000_000_000n;
    const high: GasQuotes = { ...QUOTES, l1WeiPerGas: 80_000_000_000n };
    const lots: DustLot[] = [
      lot({
        id: "skynt-l1",
        chain: "ethereum",
        address: SKYNT_PORTFOLIO,
        role: "skynt_portfolio",
        amountAtomic: dust,
      }),
    ];
    const steps = [
      planEvmSweep({
        lot: lots[0],
        gasPriceWei: high.l1WeiPerGas,
        gasLimit: ENGINE_GAS.l1Transfer,
        signer: SKYNT_PORTFOLIO,
        signerOwnsSource: true,
        destMode: "vault",
      }),
    ];
    const profit = evaluateProfitTest({ lots, steps, quotes: high });
    expect(profit.netWei < 0n).toBe(true);
    expect(profit.verdict).toBe("UNPROFITABLE");
    expect(profit.canFundEngineGas).toBe(false);
    expect(steps[0].executable).toBe(false);
  });

  it("BREAK-EVEN when net is within one transfer band", () => {
    expect(verdictFromNet(0n, 42_000_000_000_000n)).toBe("BREAK-EVEN");
    expect(verdictFromNet(10_000_000_000_000n, 42_000_000_000_000n)).toBe("BREAK-EVEN");
    expect(verdictFromNet(-10_000_000_000_000n, 42_000_000_000_000n)).toBe("BREAK-EVEN");
    expect(verdictFromNet(100_000_000_000_000n, 42_000_000_000_000n)).toBe("PROFITABLE");
    expect(verdictFromNet(-100_000_000_000_000n, 42_000_000_000_000n)).toBe("UNPROFITABLE");
  });

  it("does not treat genesis BTC as engine funding", () => {
    const lots: DustLot[] = [
      lot({
        id: "btc-genesis",
        chain: "bitcoin",
        address: BITCOIN_GENESIS_ADDRESS,
        role: "btc_genesis_attestation",
        amountAtomic: 50n * 100_000_000n,
        unit: "sat",
        sweepable: false,
      }),
    ];
    const steps = [planBtcSweep({ lot: lots[0], utxoCount: 1, satPerVbyte: 1n, hasBtcKey: true })];
    const profit = evaluateProfitTest({ lots, steps, quotes: QUOTES });
    expect(profit.canFundCanonicalBooty).toBe(false);
    expect(profit.verdict).toBe("UNPROFITABLE");
    expect(profit.sweepableWei).toBe(0n);
    expect(profit.unsweepableSats).toBe(50n * 100_000_000n);
  });

  it("canFundEngineGas only when remaining dust covers a real target", () => {
    const lots: DustLot[] = [
      lot({
        id: "vault-l1",
        chain: "ethereum",
        address: TREASURE_VAULT,
        role: "treasure_vault",
        amountAtomic: 20_000_000_000_000_000n, // 0.02 ETH
      }),
    ];
    const steps = [
      planEvmSweep({
        lot: lots[0],
        gasPriceWei: QUOTES.l1WeiPerGas,
        gasLimit: ENGINE_GAS.l1Transfer,
        destMode: "vault",
      }),
    ];
    const profit = evaluateProfitTest({ lots, steps, quotes: QUOTES });
    expect(profit.canFundCanonicalBooty).toBe(false);
    expect(profit.coverage.l1Claim).toBe(true);
    expect(profit.coverage.l1Deploy).toBe(true);
    expect(profit.canFundEngineGas).toBe(true);
    expect(profit.verdict).toBe("PROFITABLE");
  });

  it("writes a status artifact that can be negative and never fakes 137 ETH", () => {
    const lots: DustLot[] = [
      lot({
        id: "skynt-l1",
        chain: "ethereum",
        address: SKYNT_PORTFOLIO,
        role: "skynt_portfolio",
        amountAtomic: 160_000_000_000_000n,
      }),
    ];
    const steps = [
      planEvmSweep({
        lot: lots[0],
        gasPriceWei: QUOTES.l1WeiPerGas,
        gasLimit: ENGINE_GAS.l1Transfer,
        signer: SIGNER,
        signerOwnsSource: false,
        destMode: "vault",
      }),
    ];
    const profit = evaluateProfitTest({ lots, steps, quotes: QUOTES });
    const status = buildDustVacuumStatus({
      mode: "dry-run",
      addresses: documentedAddresses({ operatorSigner: SIGNER }),
      lots,
      steps,
      profit,
      signer: { address: SIGNER, source: "solana_keypair", matchesSkyntPortfolio: false },
    });
    expect(status.kind).toBe("dust-vacuum-status");
    expect(status.version).toBe("1.2.0");
    expect(status.maxLimit.dustThreshold).toBe("value_gt_sweep_fee");
    expect(status.maxLimit.minDustWei).toBe("0");
    expect(status.maxLimit.arbitraryCutoffWei).toBeNull();
    expect(status.maxLimit.watchIntervalMs).toBe(60_000);
    expect(status.maxLimit.watchBackoffOn429).toBe(true);
    expect(status.maxLimit.bitcoinGenesisSweepable).toBe(false);
    expect(status.netProfit.canBeNegative).toBe(true);
    expect(status.engine.canFundCanonicalBooty).toBe(false);
    expect(status.engine.canonicalBootyEth).toBe(CANONICAL_BOOTY_ETH);
    expect(status.engine.note).toMatch(/cannot mint/);
    expect(status.dustFound[0].amountAtomic).toBe("160000000000000");
    expect(status.rpc.ethereum).toBe("https://ethereum.publicnode.com");
    expect(status.rpc.ethereum).not.toContain("llamarpc");
    expect(signerOwnsLot(lots[0], SIGNER)).toBe(false);
    expect(signerOwnsLot(lots[0], SKYNT_PORTFOLIO)).toBe(true);
  });

  it("formats and estimates stay honest", () => {
    expect(formatAtomic(160_000_000_000_000n, "wei")).toMatch(/0\.00016/);
    expect(btcSweepFeeSats(1, 4n)).toBe((78n + 68n) * 4n);
    expect(solDeployCostWeiEquiv()).toBeGreaterThan(0n);
    expect(evmTransferCostWei(2_000_000_000n)).toBe(42_000_000_000_000n);
  });
});
