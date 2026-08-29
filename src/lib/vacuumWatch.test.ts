import { describe, expect, it } from "vitest";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { BITCOIN_GENESIS_ADDRESS } from "./skyntProvenance";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  BTC_ATTESTATION_TAPROOT,
  ERC20_ABI,
  SKYNT_PORTFOLIO,
  SOLANA_DEPLOY_WALLET,
  SOLANA_DERIVED_EVM,
  VACUUM_INTERVAL_MS_DEFAULT,
  WATCHED_SPENDERS,
  WATCHED_TOKENS,
  WATCH_GAS,
  applyExecutionGates,
  buildVacuumWatchStatus,
  documentedWallets,
  encodeErc20Approve,
  encodeErc20Transfer,
  encodeL2EthWithdraw,
  evaluateWatchProfit,
  evmCostWei,
  isBitcoinGenesisAddress,
  isBitcoinSweepable,
  isEvmAddress,
  isLiveBroadcastEnabled,
  isOwnedEvmAddress,
  isOwnedSolanaAddress,
  isRevokeEnabled,
  parseAtomic,
  scanAllowances,
  scanFailedTxRefunds,
  scanForgottenSends,
  scanL2Bridges,
  scanSolanaRent,
  verdictFromNet,
  watchIntervalMs,
  weiToEthNumber,
  type WatchQuotes,
} from "./vacuumWatch";

const STRANGER = "0x2222222222222222222222222222222222222222";
const QUOTES: WatchQuotes = {
  l1WeiPerGas: 2_000_000_000n, // 2 gwei
  zkWeiPerGas: 25_000_000n,
  solanaFeeLamports: 5_000n,
};

describe("vacuumWatch allowlist", () => {
  it("locks documented vault, SKYNT, Solana deploy, and derived EVM", () => {
    expect(TREASURE_VAULT).toBe("0xc5a47c9adab637d1caa791cce193079d22c8cb20");
    expect(SKYNT_PORTFOLIO).toBe("0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A");
    expect(SKYNT_PORTFOLIO).toBe(SKYNT_SOURCE_WALLET);
    expect(SOLANA_DEPLOY_WALLET).toBe("ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt");
    expect(SOLANA_DERIVED_EVM).toBe("0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6");
    expect(isEvmAddress(SOLANA_DERIVED_EVM)).toBe(true);
  });

  it("allows only owned EVM wallets and refuses strangers", () => {
    expect(isOwnedEvmAddress(TREASURE_VAULT)).toBe(true);
    expect(isOwnedEvmAddress(SKYNT_PORTFOLIO)).toBe(true);
    expect(isOwnedEvmAddress(SOLANA_DERIVED_EVM)).toBe(true);
    expect(isOwnedEvmAddress(STRANGER)).toBe(false);
    expect(isOwnedEvmAddress(STRANGER, STRANGER)).toBe(true);
    expect(isOwnedSolanaAddress(SOLANA_DEPLOY_WALLET)).toBe(true);
    expect(isOwnedSolanaAddress("9x1111111111111111111111111111111111111111111")).toBe(false);
  });

  it("marks bitcoin genesis and taproot unsweepable", () => {
    expect(isBitcoinGenesisAddress(BITCOIN_GENESIS_ADDRESS)).toBe(true);
    expect(isBitcoinSweepable(BITCOIN_GENESIS_ADDRESS)).toBe(false);
    expect(isBitcoinSweepable(BTC_ATTESTATION_TAPROOT)).toBe(false);
    const btc = documentedWallets().filter((w) => w.chain === "bitcoin");
    expect(btc.every((w) => w.sweepable === false)).toBe(true);
  });
});

describe("vacuumWatch parsers never invent 137 ETH", () => {
  it("parseAtomic fails closed to 0n", () => {
    expect(parseAtomic(undefined)).toBe(0n);
    expect(parseAtomic(null)).toBe(0n);
    expect(parseAtomic("0x")).toBe(0n);
    expect(parseAtomic("not-hex")).toBe(0n);
    expect(parseAtomic(-5)).toBe(0n);
    expect(parseAtomic("0x2710")).toBe(10000n);
  });

  it("weiToEthNumber does not default to canonical booty", () => {
    expect(weiToEthNumber(0n)).toBe(0);
    expect(weiToEthNumber(1_000_000_000_000_000_000n)).toBe(1);
  });
});

describe("failed-tx refund scanner", () => {
  it("refuses stranger refunds and does not sweep the vault", () => {
    const findings = scanFailedTxRefunds(
      [
        { address: STRANGER, role: "operator_signer", wei: 10n ** 18n, failedTxCount: 3 },
        { address: TREASURE_VAULT, role: "treasure_vault", wei: 10n ** 16n, failedTxCount: 1 },
      ],
      QUOTES,
    );
    expect(findings.find((f) => f.from === STRANGER)?.blocker).toBe("stranger_wallet_refused");
    expect(findings.find((f) => f.role === "treasure_vault")?.action).toBe("inventory_only");
  });

  it("marks leftover SKYNT wei UNPROFITABLE when dust < gas", () => {
    const findings = scanFailedTxRefunds(
      [{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", wei: 1_000n, failedTxCount: 2 }],
      QUOTES,
    );
    const f = findings[0];
    expect(f.profitable).toBe(false);
    expect(f.action).toBe("skip");
    expect(evaluateWatchProfit(findings).verdict).toBe("UNPROFITABLE");
  });

  it("plans consolidate when leftover exceeds gas", () => {
    const findings = scanFailedTxRefunds(
      [{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", wei: 10n ** 16n, failedTxCount: 1 }],
      QUOTES,
    );
    expect(findings[0].action).toBe("consolidate_to_vault");
    expect(findings[0].to).toBe(TREASURE_VAULT);
    expect(findings[0].profitable).toBe(true);
  });
});

describe("L2 bridge scanner", () => {
  it("skips unused L2 dust below withdraw gas", () => {
    const findings = scanL2Bridges(
      [{ address: TREASURE_VAULT, role: "treasure_vault", l2Wei: 1_000n }],
      QUOTES,
    );
    expect(findings[0].action).toBe("skip");
    expect(findings[0].profitable).toBe(false);
  });

  it("plans L2 withdraw when unused bridge balance exceeds reserve + gas", () => {
    const findings = scanL2Bridges(
      [{ address: TREASURE_VAULT, role: "treasure_vault", l2Wei: 10n ** 16n }],
      QUOTES,
    );
    expect(findings[0].action).toBe("withdraw_l2");
    expect(findings[0].profitable).toBe(true);
  });

  it("does not count inventory-only unclaimed withdrawals as profit", () => {
    const findings = scanL2Bridges(
      [
        {
          address: TREASURE_VAULT,
          role: "treasure_vault",
          l2Wei: 0n,
          unclaimedWithdrawalWei: 10n ** 18n,
          unclaimedProofReady: false,
        },
      ],
      QUOTES,
    );
    expect(evaluateWatchProfit(findings).recoverableWei).toBe(0n);
  });

  it("inventories unclaimed withdrawals without a merkle proof", () => {
    const findings = scanL2Bridges(
      [
        {
          address: TREASURE_VAULT,
          role: "treasure_vault",
          l2Wei: 0n,
          unclaimedWithdrawalWei: 10n ** 18n,
          unclaimedProofReady: false,
        },
      ],
      QUOTES,
    );
    const claim = findings.find((f) => f.action === "inventory_only" || f.id.startsWith("l2-unclaimed"));
    expect(claim?.blocker).toBe("unclaimed_withdrawal_needs_merkle_proof");
  });
});

describe("allowance scanner", () => {
  const weth = WATCHED_TOKENS[0];
  const uni = WATCHED_SPENDERS[0];

  it("treats stuck allowances as security-only (not profit)", () => {
    const findings = scanAllowances(
      [{ owner: SKYNT_PORTFOLIO, role: "skynt_portfolio", token: weth, spender: uni, allowance: 10n ** 24n }],
      QUOTES,
    );
    expect(findings[0].action).toBe("revoke_allowance");
    expect(findings[0].profitable).toBe(false);
    expect(evaluateWatchProfit(findings).verdict).toBe("UNPROFITABLE");
  });

  it("refuses stranger allowances", () => {
    const findings = scanAllowances(
      [{ owner: STRANGER, role: "operator_signer", token: weth, spender: uni, allowance: 1n }],
      QUOTES,
    );
    expect(findings[0].blocker).toBe("stranger_wallet_refused");
  });
});

describe("forgotten send scanner", () => {
  it("prices USDC via the in-repo ETH/USD oracle so leftover stables count", () => {
    const usdc = WATCHED_TOKENS.find((t) => t.symbol === "USDC")!;
    const findings = scanForgottenSends(
      [{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", token: usdc, amountAtomic: 1_000_000n }],
      QUOTES,
    );
    expect(findings[0].action).toBe("consolidate_to_vault");
    expect(findings[0].profitable).toBe(true);
    expect(findings[0].sweepAtomic).toBe(1_000_000n);
  });

  it("sweeps SKYNT 0.00016 ETH dust that the old 0.0005 reserve skipped", () => {
    const findings = scanFailedTxRefunds(
      [{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", wei: 160_000_000_000_000n }],
      QUOTES,
    );
    expect(findings[0].action).toBe("consolidate_to_vault");
    expect(findings[0].profitable).toBe(true);
  });

  it("treats WETH as wei-equivalent and can be profitable", () => {
    const weth = WATCHED_TOKENS.find((t) => t.symbol === "WETH")!;
    const findings = scanForgottenSends(
      [{ address: SOLANA_DERIVED_EVM, role: "solana_derived_evm", token: weth, amountAtomic: 10n ** 16n }],
      QUOTES,
    );
    expect(findings[0].action).toBe("consolidate_to_vault");
    expect(findings[0].profitable).toBe(true);
  });
});

describe("solana rent scanner", () => {
  it("plans close on empty owned ATAs when rent > fee", () => {
    const findings = scanSolanaRent(
      [
        {
          pubkey: "Ata111111111111111111111111111111111111111",
          owner: SOLANA_DEPLOY_WALLET,
          mint: "Mint11111111111111111111111111111111111111",
          amount: 0n,
          lamports: 2_039_280n,
        },
      ],
      QUOTES,
    );
    expect(findings[0].action).toBe("close_ata");
    expect(findings[0].profitable).toBe(true);
    expect(evaluateWatchProfit(findings).verdict).toBe("PROFITABLE");
  });

  it("refuses stranger ATAs", () => {
    const findings = scanSolanaRent(
      [
        {
          pubkey: "Ata222222222222222222222222222222222222222",
          owner: "9x1111111111111111111111111111111111111111111",
          mint: "Mint11111111111111111111111111111111111111",
          amount: 0n,
          lamports: 2_039_280n,
        },
      ],
      QUOTES,
    );
    expect(findings[0].blocker).toBe("stranger_wallet_refused");
    expect(evaluateWatchProfit(findings).recoverableLamports).toBe(0n);
  });
});

describe("execution gates + status", () => {
  it("defaults to dry-run — live and revoke flags are explicit", () => {
    expect(isLiveBroadcastEnabled({})).toBe(false);
    expect(isLiveBroadcastEnabled({ VACUUM_LIVE: "1" })).toBe(true);
    expect(isRevokeEnabled({})).toBe(false);
    expect(isRevokeEnabled({ VACUUM_REVOKE: "true" })).toBe(true);
    expect(watchIntervalMs({})).toBe(VACUUM_INTERVAL_MS_DEFAULT);
    expect(watchIntervalMs({ VACUUM_INTERVAL_MS: "500" })).toBe(VACUUM_INTERVAL_MS_DEFAULT);
    expect(watchIntervalMs({ VACUUM_INTERVAL_MS: "120000" })).toBe(120000);
  });

  it("never marks actions executable in dry-run", () => {
    const raw = scanFailedTxRefunds(
      [{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", wei: 10n ** 16n }],
      QUOTES,
    );
    const gated = applyExecutionGates(raw, { live: false, revoke: false, signerAddress: SKYNT_PORTFOLIO });
    expect(gated.every((f) => f.executable === false)).toBe(true);
  });

  it("live still fail-closes when signer does not own the source", () => {
    const raw = scanFailedTxRefunds(
      [{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", wei: 10n ** 16n }],
      QUOTES,
    );
    const gated = applyExecutionGates(raw, {
      live: true,
      revoke: false,
      signerAddress: SOLANA_DERIVED_EVM,
    });
    expect(gated[0].executable).toBe(false);
    expect(gated[0].blocker).toBe("signer_does_not_own_source");
  });

  it("builds a watch status with honest UNPROFITABLE and no invented booty", () => {
    const findings = applyExecutionGates(
      scanFailedTxRefunds([{ address: SKYNT_PORTFOLIO, role: "skynt_portfolio", wei: 0n }], QUOTES),
      { live: false, revoke: false },
    );
    const status = buildVacuumWatchStatus({
      mode: "dry-run",
      intervalMs: VACUUM_INTERVAL_MS_DEFAULT,
      cycle: 1,
      rpc: {
        ethereum: "https://ethereum.publicnode.com",
        zksync: "https://mainnet.era.zksync.io",
        solana: "https://api.mainnet-beta.solana.com",
      },
      findings,
    });
    expect(status.kind).toBe("dust-vacuum-status");
    expect(status.role).toBe("watch-daemon");
    expect(status.mode).toBe("dry-run");
    expect(status.profit.verdict).toBe("UNPROFITABLE");
    expect(status.profit.recoverableEth).toBe(0);
    expect(status.live.enabled).toBe(false);
    expect(status.scanners).toContain("solana_rent");
  });
});

describe("encoders + gas math", () => {
  it("encodes revoke (approve 0) and L2 withdraw without value", () => {
    const revoke = encodeErc20Approve(WATCHED_SPENDERS[0].address, 0n);
    const transfer = encodeErc20Transfer(TREASURE_VAULT as `0x${string}`, 1n);
    const withdraw = encodeL2EthWithdraw(TREASURE_VAULT as `0x${string}`);
    expect(revoke.startsWith("0x")).toBe(true);
    expect(transfer.startsWith("0x")).toBe(true);
    expect(withdraw.startsWith("0x")).toBe(true);
    expect(ERC20_ABI.find((x) => x.name === "approve")).toBeTruthy();
  });

  it("verdict helpers are fail-closed around zero", () => {
    expect(verdictFromNet(-1n)).toBe("UNPROFITABLE");
    expect(verdictFromNet(0n)).toBe("BREAK-EVEN");
    expect(verdictFromNet(1n)).toBe("PROFITABLE");
    expect(evmCostWei(2_000_000_000n, WATCH_GAS.l1Transfer)).toBe(42_000_000_000_000n);
  });
});
