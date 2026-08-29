/**
 * 24/7 MAINNET vacuum watch — leftover refunds, L2 bridges, allowances,
 * forgotten test sends, Solana rent. Documented wallets only.
 *
 * Never sweeps strangers. Never invents 137 ETH. Bitcoin genesis is attestation-only.
 * Dry-run is the default; VACUUM_LIVE=1 is required to broadcast.
 */

import { encodeFunctionData, getAddress, type Hex } from "viem";
import { ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { BITCOIN_GENESIS_ADDRESS } from "./skyntProvenance";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { ZKSYNC_L2_ETH_TOKEN, ZKSYNC_L2_SHARED_BRIDGE } from "./bootySwapFinalize";

export { ZKSYNC_L2_ETH_TOKEN, ZKSYNC_L2_SHARED_BRIDGE };

export const ETHEREUM_RPC_DEFAULT = "https://ethereum.publicnode.com";
export const ZKSYNC_RPC_DEFAULT = "https://mainnet.era.zksync.io";
export const SOLANA_RPC_DEFAULT = "https://api.mainnet-beta.solana.com";
export const VACUUM_INTERVAL_MS_DEFAULT = 60_000;
export const DUST_VACUUM_STATUS_PATH = "/treasure/dust-vacuum-status.json";

export const SKYNT_PORTFOLIO = SKYNT_SOURCE_WALLET;
export const SOLANA_DEPLOY_WALLET = "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt";
/** Solana-derived secp256k1 operator (first 32 bytes of deploy keypair). */
export const SOLANA_DERIVED_EVM = "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";
export const BTC_ATTESTATION_TAPROOT = "bc1pql83shz0m4znewzk82u2k5mdgeh94r3c8ks9ws00m4dm26qnjvyq0prk4n";

/** zkSync Era L1 Diamond (Mailbox / finalizeEthWithdrawal). */
export const ZKSYNC_L1_DIAMOND = "0x32400084C286CF3E17e7B677ea9583e60c1ace52";

/** @deprecated fixed reserves left money on the table — use live fee only. */
export const L2_GAS_RESERVE_WEI = 0n;
export const L1_GAS_RESERVE_WEI = 0n;

/** 1 whole stablecoin → wei at the in-repo ETH/USD oracle (never invents 137 ETH). */
export const STABLE_WEI_PER_WHOLE = 10n ** 18n / BigInt(ETH_USD_ORACLE);

export const WATCH_GAS = {
  l1Transfer: 21_000n,
  l1Approve: 46_000n,
  l1Erc20Transfer: 65_000n,
  l1Claim: 180_000n,
  zkWithdraw: 250_000n,
  zkWithdrawL1Finalize: 150_000n,
  solanaTxLamports: 5_000n,
  solanaAtaRentLamports: 2_039_280n,
} as const;

export type ProfitVerdict = "PROFITABLE" | "BREAK-EVEN" | "UNPROFITABLE";
export type WatchChain = "ethereum" | "zksync" | "solana" | "bitcoin";
export type ScannerKind =
  | "failed_tx_refund"
  | "l2_bridge"
  | "erc20_allowance"
  | "forgotten_send"
  | "solana_rent";

export type WatchRole =
  | "treasure_vault"
  | "skynt_portfolio"
  | "solana_derived_evm"
  | "solana_deploy"
  | "btc_genesis_attestation"
  | "btc_taproot_attestation"
  | "operator_signer";

export type WatchAction =
  | "consolidate_to_vault"
  | "withdraw_l2"
  | "claim_l1_withdrawal"
  | "revoke_allowance"
  | "close_ata"
  | "inventory_only"
  | "skip";

export type DocumentedWallet = {
  id: string;
  chain: WatchChain;
  address: string;
  role: WatchRole;
  sweepable: boolean;
  reason: string;
};

export type WatchFinding = {
  id: string;
  scanner: ScannerKind;
  chain: WatchChain;
  from: string;
  to: string;
  role: WatchRole;
  amountAtomic: bigint;
  /** Raw units to broadcast (token amount / ETH send). Defaults to netAtomic. */
  sweepAtomic?: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
  unit: "wei" | "lamport" | "sat" | "allowance";
  action: WatchAction;
  executable: boolean;
  profitable: boolean;
  blocker?: string;
  detail: string;
};

export type WatchQuotes = {
  l1WeiPerGas: bigint;
  zkWeiPerGas: bigint;
  solanaFeeLamports: bigint;
};

export type WatchedToken = {
  symbol: string;
  address: `0x${string}`;
  decimals: number;
  /** When set, 1 token unit converts to this many wei-equivalent (WETH = 1e18). */
  weiPerWhole?: bigint;
};

export type WatchedSpender = {
  id: string;
  address: `0x${string}`;
  label: string;
};

export const WATCHED_TOKENS: WatchedToken[] = [
  { symbol: "WETH", address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18, weiPerWhole: 10n ** 18n },
  { symbol: "USDC", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
  { symbol: "USDT", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
  { symbol: "DAI", address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18, weiPerWhole: STABLE_WEI_PER_WHOLE },
];

export const WATCHED_SPENDERS: WatchedSpender[] = [
  { id: "uni-v2", address: "0x7a250d5630B4cF539739dFF2C5dAcb4c659F2488", label: "Uniswap V2 Router" },
  { id: "uni-v3", address: "0xE592427A0AEce92De3Edee1F18E0157C05861564", label: "Uniswap V3 Router" },
  { id: "uni-universal", address: "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD", label: "Uniswap Universal Router" },
  { id: "permit2", address: "0x000000000022D473030F116dDEE9F6B43aC78BA3", label: "Permit2" },
  { id: "zksync-diamond", address: ZKSYNC_L1_DIAMOND, label: "zkSync Era Diamond" },
  { id: "wormhole-token", address: "0x3ee18B2214AFF97000D974cf647E7C347E8fa585", label: "Wormhole Token Bridge" },
];

export const ERC20_ABI = [
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export const L2_ETH_WITHDRAW_ABI = [
  {
    type: "function",
    name: "withdraw",
    stateMutability: "payable",
    inputs: [{ name: "_l1Receiver", type: "address" }],
    outputs: [],
  },
] as const;

export type VacuumWatchStatus = {
  kind: "dust-vacuum-status";
  version: "1.1.0";
  role: "watch-daemon";
  updatedAt: string;
  mode: "dry-run" | "live";
  intervalMs: number;
  cycle: number;
  rpc: { ethereum: string; zksync: string; solana: string };
  wallets: Array<{
    id: string;
    chain: WatchChain;
    address: string;
    role: WatchRole;
    sweepable: boolean;
  }>;
  scanners: ScannerKind[];
  findings: Array<{
    id: string;
    scanner: ScannerKind;
    chain: WatchChain;
    from: string;
    to: string;
    amountAtomic: string;
    feeAtomic: string;
    netAtomic: string;
    unit: WatchFinding["unit"];
    action: WatchAction;
    executable: boolean;
    profitable: boolean;
    blocker?: string;
    detail: string;
  }>;
  profit: {
    recoverableWei: string;
    costWei: string;
    netWei: string;
    recoverableEth: number;
    netEth: number;
    recoverableLamports: string;
    costLamports: string;
    netLamports: string;
    verdict: ProfitVerdict;
    note: string;
  };
  signer: {
    present: boolean;
    address: string | null;
    source: string | null;
  };
  live: {
    enabled: boolean;
    revokeEnabled: boolean;
    broadcasts: Array<{ id: string; txHash: string; chain: WatchChain }>;
  };
  blockers: string[];
  note: string;
};

export function normalizeEvm(address: string): string {
  return address.trim().toLowerCase();
}

export function isEvmAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value.trim());
}

export function isSolanaAddress(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value.trim());
}

export function parseAtomic(value: unknown): bigint {
  if (typeof value === "bigint") return value < 0n ? 0n : value;
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return BigInt(Math.floor(value));
  }
  if (typeof value === "string") {
    const t = value.trim();
    if (!t || t === "0x" || t === "0x0") return 0n;
    try {
      if (t.startsWith("0x") || t.startsWith("0X")) return BigInt(t);
      if (/^\d+$/.test(t)) return BigInt(t);
    } catch {
      return 0n;
    }
  }
  return 0n;
}

export function weiToEthNumber(wei: bigint): number {
  const neg = wei < 0n;
  const abs = neg ? -wei : wei;
  const n = Number(abs) / 1e18;
  return neg ? -n : n;
}

export function evmCostWei(gasPriceWei: bigint, gasLimit: bigint): bigint {
  if (gasPriceWei < 0n || gasLimit < 0n) return 0n;
  return gasPriceWei * gasLimit;
}

/** Sweep anything whose gross strictly beats the live fee — no 0.0005 withhold. */
export function spendableAfterFee(balance: bigint, feeWei: bigint): bigint {
  if (balance <= 0n || feeWei < 0n) return 0n;
  return balance > feeWei ? balance : 0n;
}

export function isLiveBroadcastEnabled(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  const v = env.VACUUM_LIVE;
  return v === "1" || v === "true";
}

export function isRevokeEnabled(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  const v = env.VACUUM_REVOKE;
  return v === "1" || v === "true";
}

export function watchIntervalMs(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): number {
  const raw = Number(env.VACUUM_INTERVAL_MS ?? VACUUM_INTERVAL_MS_DEFAULT);
  if (!Number.isFinite(raw) || raw < 1_000) return VACUUM_INTERVAL_MS_DEFAULT;
  return Math.floor(raw);
}

export function verdictFromNet(net: bigint, band = 0n): ProfitVerdict {
  const b = band < 0n ? 0n : band;
  if (net > b) return "PROFITABLE";
  if (net < -b) return "UNPROFITABLE";
  return "BREAK-EVEN";
}

const BASE_OWNED_EVM = new Set([
  normalizeEvm(TREASURE_VAULT),
  normalizeEvm(SKYNT_PORTFOLIO),
  normalizeEvm(SOLANA_DERIVED_EVM),
]);

export function ownedEvmSet(operatorSigner?: string | null): Set<string> {
  const set = new Set(BASE_OWNED_EVM);
  if (operatorSigner && isEvmAddress(operatorSigner)) set.add(normalizeEvm(operatorSigner));
  return set;
}

export function isOwnedEvmAddress(address: string, operatorSigner?: string | null): boolean {
  if (!isEvmAddress(address)) return false;
  return ownedEvmSet(operatorSigner).has(normalizeEvm(address));
}

export function isOwnedSolanaAddress(address: string): boolean {
  return address.trim() === SOLANA_DEPLOY_WALLET;
}

export function isBitcoinGenesisAddress(address: string): boolean {
  return address.trim() === BITCOIN_GENESIS_ADDRESS;
}

export function isBitcoinSweepable(_address: string): boolean {
  return false;
}

export function documentedWallets(operatorSigner?: string | null): DocumentedWallet[] {
  const list: DocumentedWallet[] = [
    {
      id: "vault-l1",
      chain: "ethereum",
      address: TREASURE_VAULT,
      role: "treasure_vault",
      sweepable: false,
      reason: "Treasure vault is the consolidate destination, not a stranger sweep source",
    },
    {
      id: "vault-zksync",
      chain: "zksync",
      address: TREASURE_VAULT,
      role: "treasure_vault",
      sweepable: true,
      reason: "Unused zkSync vault ETH — withdraw to L1 vault when above gas reserve",
    },
    {
      id: "skynt-l1",
      chain: "ethereum",
      address: SKYNT_PORTFOLIO,
      role: "skynt_portfolio",
      sweepable: true,
      reason: "SKYNT portfolio leftovers / failed-tx refunds / forgotten test sends",
    },
    {
      id: "skynt-zksync",
      chain: "zksync",
      address: SKYNT_PORTFOLIO,
      role: "skynt_portfolio",
      sweepable: true,
      reason: "SKYNT unused L2 bridge balance",
    },
    {
      id: "sol-derived-l1",
      chain: "ethereum",
      address: SOLANA_DERIVED_EVM,
      role: "solana_derived_evm",
      sweepable: true,
      reason: "Solana-derived operator EVM — gas leftovers and test sends",
    },
    {
      id: "sol-derived-zksync",
      chain: "zksync",
      address: SOLANA_DERIVED_EVM,
      role: "solana_derived_evm",
      sweepable: true,
      reason: "Solana-derived operator leftover on zkSync",
    },
    {
      id: "sol-deploy",
      chain: "solana",
      address: SOLANA_DEPLOY_WALLET,
      role: "solana_deploy",
      sweepable: true,
      reason: "Close empty ATAs and reclaim rent-exempt leftovers",
    },
    {
      id: "btc-genesis",
      chain: "bitcoin",
      address: BITCOIN_GENESIS_ADDRESS,
      role: "btc_genesis_attestation",
      sweepable: false,
      reason: "Historic Bitcoin genesis coinbase — attestation only. Never sweep.",
    },
    {
      id: "btc-taproot",
      chain: "bitcoin",
      address: BTC_ATTESTATION_TAPROOT,
      role: "btc_taproot_attestation",
      sweepable: false,
      reason: "Genesis taproot attestation — inventory only; no BTC key in this daemon",
    },
  ];

  if (operatorSigner && isEvmAddress(operatorSigner) && !BASE_OWNED_EVM.has(normalizeEvm(operatorSigner))) {
    list.push(
      {
        id: "operator-l1",
        chain: "ethereum",
        address: operatorSigner,
        role: "operator_signer",
        sweepable: true,
        reason: "Operator signer leftovers — consolidate to vault when profitable",
      },
      {
        id: "operator-zksync",
        chain: "zksync",
        address: operatorSigner,
        role: "operator_signer",
        sweepable: true,
        reason: "Operator signer leftover on zkSync",
      },
    );
  }

  return list;
}

export function roleForEvm(address: string, operatorSigner?: string | null): WatchRole | null {
  const n = normalizeEvm(address);
  if (n === normalizeEvm(TREASURE_VAULT)) return "treasure_vault";
  if (n === normalizeEvm(SKYNT_PORTFOLIO)) return "skynt_portfolio";
  if (n === normalizeEvm(SOLANA_DERIVED_EVM)) return "solana_derived_evm";
  if (operatorSigner && n === normalizeEvm(operatorSigner)) return "operator_signer";
  return null;
}

function checksumEvm(address: string): `0x${string}` {
  return getAddress(address.toLowerCase() as `0x${string}`);
}

export function encodeErc20Approve(spender: `0x${string}`, amount: bigint): Hex {
  return encodeFunctionData({
    abi: ERC20_ABI,
    functionName: "approve",
    args: [checksumEvm(spender), amount],
  });
}

export function encodeErc20Transfer(to: `0x${string}`, amount: bigint): Hex {
  return encodeFunctionData({
    abi: ERC20_ABI,
    functionName: "transfer",
    args: [checksumEvm(to), amount],
  });
}

export function encodeL2EthWithdraw(l1Receiver: `0x${string}`): Hex {
  return encodeFunctionData({
    abi: L2_ETH_WITHDRAW_ABI,
    functionName: "withdraw",
    args: [checksumEvm(l1Receiver)],
  });
}

function findingBase(
  partial: Omit<WatchFinding, "netAtomic" | "profitable" | "executable"> & {
    executable?: boolean;
  },
): WatchFinding {
  const net = partial.amountAtomic - partial.feeAtomic;
  const securityOnly = partial.unit === "allowance";
  return {
    ...partial,
    netAtomic: net,
    profitable: !securityOnly && net > 0n,
    executable: partial.executable ?? false,
  };
}

export type FailedTxInput = {
  address: string;
  role: WatchRole;
  wei: bigint;
  failedTxCount?: number;
  lastFailedTxHash?: string | null;
};

/**
 * Failed txs refund unused gas / value to the sender automatically.
 * This scanner inventories leftover ETH on owned non-vault wallets that can
 * be consolidated after those refunds land.
 */
export function scanFailedTxRefunds(input: FailedTxInput[], quotes: WatchQuotes): WatchFinding[] {
  const fee = evmCostWei(quotes.l1WeiPerGas, WATCH_GAS.l1Transfer);
  const out: WatchFinding[] = [];

  for (const row of input) {
    if (!isOwnedEvmAddress(row.address)) {
      out.push(
        findingBase({
          id: `refund-stranger-${normalizeEvm(row.address).slice(0, 10)}`,
          scanner: "failed_tx_refund",
          chain: "ethereum",
          from: row.address,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: 0n,
          feeAtomic: 0n,
          unit: "wei",
          action: "skip",
          blocker: "stranger_wallet_refused",
          detail: "Never sweep third-party addresses",
        }),
      );
      continue;
    }
    if (row.role === "treasure_vault") {
      out.push(
        findingBase({
          id: "refund-vault-retain",
          scanner: "failed_tx_refund",
          chain: "ethereum",
          from: row.address,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: 0n,
          feeAtomic: 0n,
          unit: "wei",
          action: "inventory_only",
          detail: `Vault holds ${weiToEthNumber(row.wei)} ETH — destination, not a refund sweep`,
        }),
      );
      continue;
    }

    const gross = spendableAfterFee(row.wei, fee);
    const failedNote =
      row.failedTxCount && row.failedTxCount > 0
        ? `${row.failedTxCount} failed tx(s) observed; leftover refunds sit on the sender`
        : "No failed-tx explorer rows; leftover sender wei still inventoried";

    out.push(
      findingBase({
        id: `refund-${row.role}`,
        scanner: "failed_tx_refund",
        chain: "ethereum",
        from: row.address,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: gross,
        sweepAtomic: gross > fee ? gross - fee : 0n,
        feeAtomic: gross > 0n ? fee : 0n,
        unit: "wei",
        action: gross > fee ? "consolidate_to_vault" : "skip",
        blocker: row.wei > 0n && gross <= fee ? "dust_below_gas" : undefined,
        detail: `${failedNote}. Gross ${weiToEthNumber(row.wei)} ETH vs live fee ${weiToEthNumber(fee)} ETH (no 0.0005 withhold).`,
      }),
    );
  }

  return out;
}

export type L2BridgeInput = {
  address: string;
  role: WatchRole;
  l2Wei: bigint;
  unclaimedWithdrawalWei?: bigint;
  unclaimedProofReady?: boolean;
};

export function scanL2Bridges(input: L2BridgeInput[], quotes: WatchQuotes): WatchFinding[] {
  const withdrawFee = evmCostWei(quotes.zkWeiPerGas, WATCH_GAS.zkWithdraw);
  const claimFee = evmCostWei(quotes.l1WeiPerGas, WATCH_GAS.l1Claim);
  const out: WatchFinding[] = [];

  for (const row of input) {
    if (!isOwnedEvmAddress(row.address)) {
      out.push(
        findingBase({
          id: `l2-stranger-${normalizeEvm(row.address).slice(0, 10)}`,
          scanner: "l2_bridge",
          chain: "zksync",
          from: row.address,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: 0n,
          feeAtomic: 0n,
          unit: "wei",
          action: "skip",
          blocker: "stranger_wallet_refused",
          detail: "Never claim or withdraw third-party L2 balances",
        }),
      );
      continue;
    }

    const pathFee = withdrawFee + evmCostWei(quotes.l1WeiPerGas, WATCH_GAS.zkWithdrawL1Finalize);
    const gross = spendableAfterFee(row.l2Wei, pathFee);
    out.push(
      findingBase({
        id: `l2-balance-${row.role}`,
        scanner: "l2_bridge",
        chain: "zksync",
        from: row.address,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: gross,
        sweepAtomic: gross > withdrawFee ? gross - withdrawFee : 0n,
        feeAtomic: gross > 0n ? pathFee : 0n,
        unit: "wei",
        action: gross > pathFee ? "withdraw_l2" : "skip",
        blocker: row.l2Wei > 0n && gross <= pathFee ? "dust_below_gas" : undefined,
        detail: `zkSync unused ${weiToEthNumber(row.l2Wei)} ETH vs L2+L1 finalize fee ${weiToEthNumber(pathFee)} ETH (no 0.0002 withhold)`,
      }),
    );

    const unclaimed = parseAtomic(row.unclaimedWithdrawalWei);
    if (unclaimed > 0n) {
      const ready = !!row.unclaimedProofReady;
      out.push(
        findingBase({
          id: `l2-unclaimed-${row.role}`,
          scanner: "l2_bridge",
          chain: "ethereum",
          from: ZKSYNC_L1_DIAMOND,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: unclaimed,
          feeAtomic: claimFee,
          unit: "wei",
          action: ready && unclaimed > claimFee ? "claim_l1_withdrawal" : "inventory_only",
          blocker: ready ? (unclaimed <= claimFee ? "dust_below_gas" : undefined) : "unclaimed_withdrawal_needs_merkle_proof",
          detail: ready
            ? `Unclaimed zkSync withdrawal ${weiToEthNumber(unclaimed)} ETH — finalizeEthWithdrawal on ${ZKSYNC_L1_DIAMOND}`
            : `Unclaimed zkSync withdrawal inventory ${weiToEthNumber(unclaimed)} ETH — set ZKSYNC_WITHDRAWAL_TX_HASH for proof`,
        }),
      );
    }
  }

  return out;
}

export type AllowanceInput = {
  owner: string;
  role: WatchRole;
  token: WatchedToken;
  spender: WatchedSpender;
  allowance: bigint;
};

export function scanAllowances(input: AllowanceInput[], quotes: WatchQuotes): WatchFinding[] {
  const fee = evmCostWei(quotes.l1WeiPerGas, WATCH_GAS.l1Approve);
  return input.map((row) => {
    if (!isOwnedEvmAddress(row.owner)) {
      return findingBase({
        id: `allow-stranger-${row.token.symbol}`,
        scanner: "erc20_allowance",
        chain: "ethereum",
        from: row.owner,
        to: row.spender.address,
        role: row.role,
        amountAtomic: 0n,
        feeAtomic: 0n,
        unit: "allowance",
        action: "skip",
        blocker: "stranger_wallet_refused",
        detail: "Never touch third-party allowances",
      });
    }
    const stuck = row.allowance > 0n;
    return findingBase({
      id: `allow-${row.role}-${row.token.symbol}-${row.spender.id}`,
      scanner: "erc20_allowance",
      chain: "ethereum",
      from: row.owner,
      to: row.spender.address,
      role: row.role,
      amountAtomic: stuck ? row.allowance : 0n,
      feeAtomic: stuck ? fee : 0n,
      unit: "allowance",
      action: stuck ? "revoke_allowance" : "skip",
      blocker: stuck ? "revoke_costs_gas_no_refund" : undefined,
      detail: stuck
        ? `Stuck ${row.token.symbol} allowance to ${row.spender.label} (${row.spender.address}). Revoke is security-only — not profit.`
        : `No ${row.token.symbol} allowance to ${row.spender.label}`,
    });
  });
}

export type ForgottenSendInput = {
  address: string;
  role: WatchRole;
  token?: WatchedToken | null;
  amountAtomic: bigint;
};

export function scanForgottenSends(input: ForgottenSendInput[], quotes: WatchQuotes): WatchFinding[] {
  const ethFee = evmCostWei(quotes.l1WeiPerGas, WATCH_GAS.l1Transfer);
  const tokenFee = evmCostWei(quotes.l1WeiPerGas, WATCH_GAS.l1Erc20Transfer);
  const out: WatchFinding[] = [];

  for (const row of input) {
    if (!isOwnedEvmAddress(row.address)) {
      out.push(
        findingBase({
          id: `send-stranger-${(row.token?.symbol ?? "eth").toLowerCase()}`,
          scanner: "forgotten_send",
          chain: "ethereum",
          from: row.address,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: 0n,
          feeAtomic: 0n,
          unit: "wei",
          action: "skip",
          blocker: "stranger_wallet_refused",
          detail: "Never sweep third-party test sends",
        }),
      );
      continue;
    }
    if (row.role === "treasure_vault") continue;

    const token = row.token;
    if (!token) {
      const gross = spendableAfterFee(row.amountAtomic, ethFee);
      out.push(
        findingBase({
          id: `send-eth-${row.role}`,
          scanner: "forgotten_send",
          chain: "ethereum",
          from: row.address,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: gross,
          sweepAtomic: gross > ethFee ? gross - ethFee : 0n,
          feeAtomic: gross > 0n ? ethFee : 0n,
          unit: "wei",
          action: gross > ethFee ? "consolidate_to_vault" : "skip",
          blocker: row.amountAtomic > 0n && gross <= ethFee ? "dust_below_gas" : undefined,
          detail: `Forgotten ETH on ${row.role}: ${weiToEthNumber(row.amountAtomic)} ETH vs live fee ${weiToEthNumber(ethFee)}`,
        }),
      );
      continue;
    }

    const priced = token.weiPerWhole != null && token.weiPerWhole > 0n;
    const weiEquiv = priced
      ? (row.amountAtomic * token.weiPerWhole) / 10n ** BigInt(token.decimals)
      : 0n;
    out.push(
      findingBase({
        id: `send-${token.symbol}-${row.role}`,
        scanner: "forgotten_send",
        chain: "ethereum",
        from: row.address,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: priced ? weiEquiv : row.amountAtomic,
        sweepAtomic: row.amountAtomic,
        feeAtomic: row.amountAtomic > 0n ? tokenFee : 0n,
        unit: priced ? "wei" : "allowance",
        action: priced && weiEquiv > tokenFee ? "consolidate_to_vault" : row.amountAtomic > 0n ? "inventory_only" : "skip",
        blocker: !priced && row.amountAtomic > 0n
          ? "no_honest_wei_price_unprofitable"
          : priced && weiEquiv > 0n && weiEquiv <= tokenFee
            ? "dust_below_gas"
            : undefined,
        detail: priced
          ? `Forgotten ${token.symbol} ≈ ${weiToEthNumber(weiEquiv)} ETH @ $${ETH_USD_ORACLE}/ETH oracle`
          : `Forgotten ${token.symbol} ${row.amountAtomic.toString()} raw — no oracle, fail-closed UNPROFITABLE`,
      }),
    );
  }

  return out;
}

export type SolanaAtaInput = {
  pubkey: string;
  owner: string;
  mint: string;
  amount: bigint;
  lamports: bigint;
};

export function scanSolanaRent(input: SolanaAtaInput[], quotes: WatchQuotes): WatchFinding[] {
  const fee = quotes.solanaFeeLamports > 0n ? quotes.solanaFeeLamports : WATCH_GAS.solanaTxLamports;
  return input.map((ata, i) => {
    if (!isOwnedSolanaAddress(ata.owner)) {
      return findingBase({
        id: `rent-stranger-${i}`,
        scanner: "solana_rent",
        chain: "solana",
        from: ata.pubkey,
        to: ata.owner,
        role: "solana_deploy",
        amountAtomic: 0n,
        feeAtomic: 0n,
        unit: "lamport",
        action: "skip",
        blocker: "stranger_wallet_refused",
        detail: "Never close third-party ATAs",
      });
    }
    const empty = ata.amount === 0n;
    const reclaim = empty ? ata.lamports : 0n;
    return findingBase({
      id: `rent-${ata.pubkey.slice(0, 8)}`,
      scanner: "solana_rent",
      chain: "solana",
      from: ata.pubkey,
      to: SOLANA_DEPLOY_WALLET,
      role: "solana_deploy",
      amountAtomic: reclaim,
      feeAtomic: empty && reclaim > 0n ? fee : 0n,
      unit: "lamport",
      action: empty && reclaim > fee ? "close_ata" : empty ? "skip" : "inventory_only",
      blocker: empty && reclaim > 0n && reclaim <= fee ? "dust_below_gas" : !empty ? "ata_not_empty" : undefined,
      detail: empty
        ? `Empty ATA ${ata.pubkey} holds ${reclaim} lamports rent (mint ${ata.mint})`
        : `ATA ${ata.pubkey} still holds ${ata.amount} tokens — not closed`,
    });
  });
}

export type ProfitSummary = {
  recoverableWei: bigint;
  costWei: bigint;
  netWei: bigint;
  recoverableLamports: bigint;
  costLamports: bigint;
  netLamports: bigint;
  verdict: ProfitVerdict;
  note: string;
};

export function evaluateWatchProfit(findings: WatchFinding[]): ProfitSummary {
  let recoverableWei = 0n;
  let costWei = 0n;
  let recoverableLamports = 0n;
  let costLamports = 0n;

  for (const f of findings) {
    if (f.action === "skip" || f.action === "inventory_only" || f.blocker === "stranger_wallet_refused") continue;
    if (f.unit === "allowance") continue;
    if (f.unit === "sat") continue;
    if (f.unit === "lamport") {
      if (f.amountAtomic > 0n) {
        recoverableLamports += f.amountAtomic;
        costLamports += f.feeAtomic;
      }
      continue;
    }
    if (f.amountAtomic > 0n) {
      recoverableWei += f.amountAtomic;
      costWei += f.feeAtomic;
    }
  }

  const netWei = recoverableWei - costWei;
  const netLamports = recoverableLamports - costLamports;
  const anyProfit = netWei > 0n || netLamports > 0n;
  const anyDust = recoverableWei > 0n || recoverableLamports > 0n;
  const verdict: ProfitVerdict = anyProfit
    ? "PROFITABLE"
    : anyDust
      ? verdictFromNet(netWei < 0n || netLamports < 0n ? -1n : 0n)
      : "UNPROFITABLE";

  const note = anyProfit
    ? "At least one lot nets more than gas / rent-close fee."
    : anyDust
      ? "Dust exists but is below gas — honest UNPROFITABLE."
      : "No sweepable leftovers on documented wallets — honest UNPROFITABLE.";

  return {
    recoverableWei,
    costWei,
    netWei,
    recoverableLamports,
    costLamports,
    netLamports,
    verdict,
    note,
  };
}

export function applyExecutionGates(
  findings: WatchFinding[],
  opts: {
    live: boolean;
    revoke: boolean;
    signerAddress?: string | null;
    solanaSignerPresent?: boolean;
  },
): WatchFinding[] {
  return findings.map((f) => {
    if (f.action === "skip" || f.action === "inventory_only") {
      return { ...f, executable: false };
    }
    if (!opts.live) {
      return {
        ...f,
        executable: false,
        blocker: f.blocker ?? "dry_run_default",
      };
    }
    if (f.action === "revoke_allowance" && !opts.revoke) {
      return {
        ...f,
        executable: false,
        blocker: "VACUUM_REVOKE=1 required for allowance broadcasts",
      };
    }
    if (f.chain === "solana") {
      if (!opts.solanaSignerPresent) {
        return { ...f, executable: false, blocker: f.blocker ?? "solana_keypair_missing" };
      }
      return { ...f, executable: f.profitable && !f.blocker };
    }
    if (f.chain === "bitcoin") {
      return { ...f, executable: false, blocker: f.blocker ?? "bitcoin_not_sweepable" };
    }
    const signer = opts.signerAddress;
    const sourceOwnedBySigner =
      !!signer &&
      isEvmAddress(signer) &&
      (normalizeEvm(f.from) === normalizeEvm(signer) ||
        (f.action === "claim_l1_withdrawal" && isOwnedEvmAddress(signer)));
    if (!sourceOwnedBySigner) {
      return {
        ...f,
        executable: false,
        blocker: f.blocker ?? "signer_does_not_own_source",
      };
    }
    if (f.action === "revoke_allowance") {
      return { ...f, executable: !f.blocker || f.blocker === "revoke_costs_gas_no_refund" };
    }
    return { ...f, executable: f.profitable && !f.blocker };
  });
}

export function buildVacuumWatchStatus(input: {
  mode: "dry-run" | "live";
  intervalMs: number;
  cycle: number;
  rpc: VacuumWatchStatus["rpc"];
  wallets?: DocumentedWallet[];
  findings: WatchFinding[];
  signer?: { present: boolean; address: string | null; source: string | null };
  revokeEnabled?: boolean;
  broadcasts?: Array<{ id: string; txHash: string; chain: WatchChain }>;
  extraBlockers?: string[];
  updatedAt?: string;
}): VacuumWatchStatus {
  const profit = evaluateWatchProfit(input.findings);
  const wallets = input.wallets ?? documentedWallets(input.signer?.address);
  const blockers = [
    ...(input.extraBlockers ?? []),
    ...input.findings.filter((f) => f.blocker && f.action !== "skip").map((f) => `${f.id}: ${f.blocker}`),
  ];
  if (!input.signer?.present && input.mode === "live") {
    blockers.push("VACUUM_LIVE set but no signing key — fail-closed, no broadcasts");
  }

  return {
    kind: "dust-vacuum-status",
    version: "1.1.0",
    role: "watch-daemon",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.mode,
    intervalMs: input.intervalMs,
    cycle: input.cycle,
    rpc: input.rpc,
    wallets: wallets.map((w) => ({
      id: w.id,
      chain: w.chain,
      address: w.address,
      role: w.role,
      sweepable: w.sweepable,
    })),
    scanners: ["failed_tx_refund", "l2_bridge", "erc20_allowance", "forgotten_send", "solana_rent"],
    findings: input.findings.map((f) => ({
      id: f.id,
      scanner: f.scanner,
      chain: f.chain,
      from: f.from,
      to: f.to,
      amountAtomic: f.amountAtomic.toString(),
      feeAtomic: f.feeAtomic.toString(),
      netAtomic: f.netAtomic.toString(),
      unit: f.unit,
      action: f.action,
      executable: f.executable,
      profitable: f.profitable,
      blocker: f.blocker,
      detail: f.detail,
    })),
    profit: {
      recoverableWei: profit.recoverableWei.toString(),
      costWei: profit.costWei.toString(),
      netWei: profit.netWei.toString(),
      recoverableEth: weiToEthNumber(profit.recoverableWei),
      netEth: weiToEthNumber(profit.netWei),
      recoverableLamports: profit.recoverableLamports.toString(),
      costLamports: profit.costLamports.toString(),
      netLamports: profit.netLamports.toString(),
      verdict: profit.verdict,
      note: profit.note,
    },
    signer: input.signer ?? { present: false, address: null, source: null },
    live: {
      enabled: input.mode === "live",
      revokeEnabled: !!input.revokeEnabled,
      broadcasts: input.broadcasts ?? [],
    },
    blockers: [...new Set(blockers)],
    note:
      "24/7 watch daemon (cursor/vacuum-watch-7402). Merge with the one-shot dust-vacuum PR if both land. Dry-run default; VACUUM_LIVE=1 to broadcast; VACUUM_REVOKE=1 to revoke allowances.",
  };
}
