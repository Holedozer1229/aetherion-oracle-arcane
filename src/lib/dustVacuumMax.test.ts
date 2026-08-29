import { describe, expect, it } from "vitest";
import { BITCOIN_GENESIS_ADDRESS } from "./skyntProvenance";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  ENGINE_GAS,
  MIN_DUST_WEI,
  OPERATOR_EVM,
  SOLANA_DEPLOY_WALLET,
  VACUUM_INTERVAL_MS_DEFAULT,
  documentedAddresses,
  evmTransferCostWei,
  isAboveEconomicFloor,
  isAllowedEvmSweepSource,
  isLiveBroadcastEnabled,
  nextWatchBackoffMs,
  planEvmSweep,
  watchIntervalMs,
  type DustLot,
} from "./dustVacuum";
import {
  MAX_L2_NETWORKS,
  PROTOCOL_DENY_EVM,
  SEED_OWNED_EVM,
  WATCHED_TOKENS,
  WATCHED_SPENDERS,
  applyMaxExecutionGates,
  documentedAddressesMax,
  extraOwnedEvmFromHits,
  extractOwnedAddressesFromArtifacts,
  scanFailedTxRefunds,
  scanLeftoverErc20,
  scanSolanaRentLeftovers,
  scanStuckAllowances,
  scanUnclaimedWithdrawals,
  scanUnusedL2Bridges,
  uniqueDocumentedAddressCount,
} from "./dustVacuumMax";

const STRANGER = "0x2222222222222222222222222222222222222222";
const EXPORT_WALLET = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

describe("max-allowable economic floor", () => {
  it("collects any amount strictly above the live sweep fee — no 0.0001 cutoff", () => {
    expect(MIN_DUST_WEI).toBe(0n);
    const fee = evmTransferCostWei(1n); // 21_000 wei
    expect(isAboveEconomicFloor(fee + 1n, fee)).toBe(true);
    expect(isAboveEconomicFloor(fee, fee)).toBe(false);
    expect(isAboveEconomicFloor(0n, fee)).toBe(false);
    const belowOldCutoff = 50_000_000_000_000n; // 0.00005 ETH < 0.0001
    const cheapFee = 1_000_000_000_000n;
    expect(belowOldCutoff < 100_000_000_000_000n).toBe(true);
    expect(isAboveEconomicFloor(belowOldCutoff, cheapFee)).toBe(true);
  });

  it("plans a 1-wei-over-fee SKYNT consolidate", () => {
    const fee = evmTransferCostWei(2n);
    const lot: DustLot = {
      id: "skynt-l1",
      chain: "ethereum",
      address: SKYNT_SOURCE_WALLET,
      role: "skynt_portfolio",
      amountAtomic: fee + 1n,
      unit: "wei",
      sweepable: true,
    };
    const step = planEvmSweep({
      lot,
      gasPriceWei: 2n,
      gasLimit: ENGINE_GAS.l1Transfer,
      signer: SKYNT_SOURCE_WALLET,
      signerOwnsSource: true,
      destMode: "vault",
    });
    expect(step.executable).toBe(true);
    expect(step.action).toBe("consolidate_to_vault");
    expect(step.netAtomic).toBe(1n);
  });
});

describe("max-allowable own-funds allowlist", () => {
  it("always documents vault, SKYNT, operator, Solana — never genesis", () => {
    const addrs = documentedAddresses();
    expect(addrs.some((a) => a.address.toLowerCase() === TREASURE_VAULT.toLowerCase())).toBe(true);
    expect(addrs.some((a) => a.address.toLowerCase() === SKYNT_SOURCE_WALLET.toLowerCase())).toBe(true);
    expect(addrs.some((a) => a.address.toLowerCase() === OPERATOR_EVM.toLowerCase())).toBe(true);
    expect(addrs.some((a) => a.address === SOLANA_DEPLOY_WALLET)).toBe(true);
    const genesis = addrs.find((a) => a.id === "btc-genesis");
    expect(genesis?.sweepable).toBe(false);
    expect(genesis?.address).toBe(BITCOIN_GENESIS_ADDRESS);
    expect(isAllowedEvmSweepSource(OPERATOR_EVM)).toBe(true);
    expect(isAllowedEvmSweepSource(STRANGER)).toBe(false);
  });

  it("expands unused L2s for each owned EVM and refuses protocol contracts", () => {
    const addrs = documentedAddressesMax();
    const counts = uniqueDocumentedAddressCount(addrs);
    expect(counts.uniqueEvm).toBe(SEED_OWNED_EVM.length);
    expect(counts.uniqueSolana).toBe(1);
    expect(counts.genesisInventoryOnly).toBe(1);
    expect(counts.slots).toBeGreaterThanOrEqual(3 * EVM_L2_PLUS_L1());
    expect(addrs.some((a) => a.chain === "arbitrum" && a.address.toLowerCase() === TREASURE_VAULT.toLowerCase())).toBe(true);
    expect(addrs.some((a) => a.chain === "base" && a.address.toLowerCase() === OPERATOR_EVM.toLowerCase())).toBe(true);
    expect(PROTOCOL_DENY_EVM.has("0x4e59b44847b379578588920ca78fbf26c0b4956c")).toBe(true);
    expect(addrs.every((a) => a.address !== "0x4e59b44847b379578588920cA78FbF26c0B4956C")).toBe(true);
  });

  it("pulls extra owned wallets from SKYNT export and labeled treasure fields only", () => {
    const hits = extractOwnedAddressesFromArtifacts(
      [
        { vault: TREASURE_VAULT, signer: OPERATOR_EVM, dest_wallet: TREASURE_VAULT },
        { create2Factory: "0x4e59b44847b379578588920cA78FbF26c0B4956C" },
        { bitcoinGenesisAddress: BITCOIN_GENESIS_ADDRESS },
      ],
      {
        skynt_meta: { wallet_address: SKYNT_SOURCE_WALLET, external_wallet: EXPORT_WALLET },
        addresses: { receiving: [EXPORT_WALLET] },
        address_history: { [EXPORT_WALLET]: [{ txid: "0xabc", height: 1 }] },
      },
    );
    const extra = extraOwnedEvmFromHits(hits);
    expect(extra.map((a) => a.toLowerCase())).toContain(EXPORT_WALLET);
    expect(hits.some((h) => h.address === BITCOIN_GENESIS_ADDRESS)).toBe(false);
    expect(hits.some((h) => h.address.toLowerCase() === "0x4e59b44847b379578588920ca78fbf26c0b4956c")).toBe(false);
    expect(isAllowedEvmSweepSource(EXPORT_WALLET, null, extra)).toBe(true);
    expect(isAllowedEvmSweepSource(STRANGER, null, extra)).toBe(false);
  });
});

function EVM_L2_PLUS_L1(): number {
  return 1 + MAX_L2_NETWORKS.length;
}

describe("max-allowable scanners refuse strangers and use economic floor", () => {
  const gas = 2_000_000_000n;

  it("failed-tx refunds consolidate own leftovers when value > fee", () => {
    const fee = evmTransferCostWei(gas, ENGINE_GAS.l1Transfer);
    const findings = scanFailedTxRefunds(
      [
        { address: SKYNT_SOURCE_WALLET, role: "skynt_portfolio", wei: fee + 5n, failedTxCount: 2 },
        { address: STRANGER, role: "operator_signer", wei: 10n ** 18n },
      ],
      gas,
    );
    expect(findings[0].action).toBe("consolidate_to_vault");
    expect(findings[0].profitable).toBe(true);
    expect(findings[1].action).toBe("skip");
    expect(findings[1].blocker).toBe("stranger_wallet_refused");
  });

  it("unused L2 + unclaimed withdrawals stay fail-closed without invented 137 ETH", () => {
    const l2 = scanUnusedL2Bridges(
      [{ address: TREASURE_VAULT, role: "treasure_vault", chain: "zksync", wei: 10n ** 16n }],
      25_000_000n,
    );
    expect(l2[0].action).toBe("withdraw_l2");
    expect(l2[0].amountAtomic).not.toBe(137_190_325_000_000_000_000n);

    const unclaimed = scanUnclaimedWithdrawals(
      [{ address: TREASURE_VAULT, role: "treasure_vault", unclaimedWei: 1_000_000_000_000_000n, proofReady: false }],
      gas,
    );
    expect(unclaimed[0].action).toBe("inventory_only");
    expect(unclaimed[0].blocker).toMatch(/merkle/);
  });

  it("leftover WETH transfers when wei-equiv > ERC-20 fee; stables without oracle stay inventory", () => {
    const weth = WATCHED_TOKENS.find((t) => t.symbol === "WETH")!;
    const usdc = WATCHED_TOKENS.find((t) => t.symbol === "USDC")!;
    const fee = evmTransferCostWei(gas, ENGINE_GAS.l1Erc20Transfer);
    const findings = scanLeftoverErc20(
      [
        { owner: OPERATOR_EVM, role: "operator_signer", token: weth, amountAtomic: fee + 10n },
        { owner: OPERATOR_EVM, role: "operator_signer", token: usdc, amountAtomic: 1_000_000n },
        { owner: STRANGER, role: "operator_signer", token: weth, amountAtomic: 10n ** 18n },
      ],
      gas,
    );
    expect(findings[0].action).toBe("transfer_erc20");
    expect(findings[1].action).toBe("inventory_only");
    expect(findings[2].blocker).toBe("stranger_wallet_refused");
  });

  it("stuck allowances are security-only (not profit) and strangers are refused", () => {
    const findings = scanStuckAllowances(
      [
        {
          owner: SKYNT_SOURCE_WALLET,
          role: "skynt_portfolio",
          token: WATCHED_TOKENS[0],
          spender: WATCHED_SPENDERS[0],
          allowance: 1n,
        },
        {
          owner: STRANGER,
          role: "operator_signer",
          token: WATCHED_TOKENS[0],
          spender: WATCHED_SPENDERS[0],
          allowance: 1n,
        },
      ],
      gas,
    );
    expect(findings[0].action).toBe("revoke_allowance");
    expect(findings[0].profitable).toBe(false);
    expect(findings[1].blocker).toBe("stranger_wallet_refused");
  });

  it("Solana rent close only for owned empty ATAs above tx fee", () => {
    const findings = scanSolanaRentLeftovers(
      [
        {
          pubkey: "Ata111111111111111111111111111111111111111",
          owner: SOLANA_DEPLOY_WALLET,
          mint: "Mint11111111111111111111111111111111111111",
          amount: 0n,
          lamports: 2_039_280n,
        },
        {
          pubkey: "Ata222222222222222222222222222222222222222",
          owner: "StrangerSo1anaWallet11111111111111111111111",
          mint: "Mint11111111111111111111111111111111111111",
          amount: 0n,
          lamports: 2_039_280n,
        },
      ],
      5_000n,
    );
    expect(findings[0].action).toBe("close_ata");
    expect(findings[0].profitable).toBe(true);
    expect(findings[1].blocker).toBe("stranger_wallet_refused");
  });

  it("dry-run default; VACUUM_LIVE / SWEEP required to mark executable", () => {
    expect(isLiveBroadcastEnabled({ VACUUM_LIVE: "1" })).toBe(true);
    expect(isLiveBroadcastEnabled({ SWEEP: "1" })).toBe(true);
    expect(isLiveBroadcastEnabled({})).toBe(false);
    expect(watchIntervalMs({})).toBe(VACUUM_INTERVAL_MS_DEFAULT);
    expect(watchIntervalMs({ VACUUM_INTERVAL_MS: "60" })).toBe(60_000);
    expect(nextWatchBackoffMs(60_000, 429)).toBe(120_000);
    expect(nextWatchBackoffMs(120_000, 200)).toBe(60_000);

    const gated = applyMaxExecutionGates(
      scanFailedTxRefunds(
        [{ address: OPERATOR_EVM, role: "operator_signer", wei: 10n ** 16n }],
        1_000_000n,
      ),
      { live: false, signerAddress: OPERATOR_EVM },
    );
    expect(gated[0].executable).toBe(false);
    expect(gated[0].blocker).toBe("dry_run_default");
  });
});
