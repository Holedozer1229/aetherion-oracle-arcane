/**
 * Maximum-allowable dust collection on OWN funds only.
 *
 * Economic floor: value > sweep fee (no 0.0001 / gas-reserve cutoff).
 * Never sweeps Bitcoin genesis or third-party wallets.
 * Never invents 137 ETH.
 */

import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { BITCOIN_GENESIS_ADDRESS } from "./skyntProvenance";
import {
  BTC_ATTESTATION_TAPROOT,
  BTC_CLAIM_VAULT,
  BTC_SPECTRAL_PAYOUT,
  ENGINE_GAS,
  EVM_DUST_CHAINS,
  OPERATOR_EVM,
  SKYNT_PORTFOLIO,
  SOLANA_DEPLOY_WALLET,
  documentedAddresses,
  evmTransferCostWei,
  isAboveEconomicFloor,
  isAllowedEvmSweepSource,
  isBitcoinGenesisAddress,
  isEvmAddress,
  isEvmDustChain,
  isOwnedSolanaAddress,
  normalizeEvm,
  type AddressRole,
  type DocumentedAddress,
  type DustChain,
  type EvmDustChain,
  type SweepAction,
  type SweepStep,
} from "./dustVacuum";

export const MAX_L2_NETWORKS: Array<{
  id: EvmDustChain;
  rpc: string;
  label: string;
}> = [
  { id: "zksync", rpc: "https://mainnet.era.zksync.io", label: "zkSync Era" },
  { id: "arbitrum", rpc: "https://arbitrum-one.publicnode.com", label: "Arbitrum One" },
  { id: "optimism", rpc: "https://optimism.publicnode.com", label: "Optimism" },
  { id: "base", rpc: "https://base.publicnode.com", label: "Base" },
  { id: "polygon", rpc: "https://polygon-bor-rpc.publicnode.com", label: "Polygon" },
  { id: "linea", rpc: "https://rpc.linea.build", label: "Linea" },
  { id: "scroll", rpc: "https://rpc.scroll.io", label: "Scroll" },
  { id: "blast", rpc: "https://rpc.blast.io", label: "Blast" },
];

export const PROTOCOL_DENY_EVM = new Set([
  "0x0000000000000000000000000000000000000000",
  "0x000000000000000000000000000000000000800a",
  "0x0000000000000000000000000000000000010003",
  "0x4e59b44847b379578588920ca78fbf26c0b4956c",
  "0x32400084c286cf3e17e7b677ea9583e60c1ace52",
  "0x3ee18b2214aff97000d974cf647e7c347e8fa585",
  "0x98f3c9e6e3face36baad05fe09d375ef1464288b",
  "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
  "0xd8b934580fce35a11b58c6d73adee468a2833fa8",
  "0x5b6c9d85465cc6ffe84039183872239657d90208",
]);

const SKYNT_EXPORT_KEYS = new Set([
  "wallet_address",
  "external_wallet",
  "receiving",
  "address_history",
]);

const TREASURE_WALLET_KEYS = new Set([
  "vault",
  "evmportfolio",
  "evmsource",
  "signer",
  "dest_wallet",
  "destwallet",
  "destaddr",
  "l2dest",
  "solanarecipient",
  "wallet_address",
  "external_wallet",
  "wallet",
]);

export type OwnedAddressHit = {
  address: string;
  kind: "evm" | "solana" | "bitcoin";
  source: "seed" | "skynt-export" | "treasure-artifact";
};

export const SEED_OWNED_EVM = [TREASURE_VAULT, SKYNT_PORTFOLIO, OPERATOR_EVM] as const;
export const SEED_OWNED_SOLANA = [SOLANA_DEPLOY_WALLET] as const;
export const SEED_OWNED_BTC = [BTC_ATTESTATION_TAPROOT, BTC_CLAIM_VAULT, BTC_SPECTRAL_PAYOUT] as const;

export function isProtocolDeniedEvm(address: string): boolean {
  return PROTOCOL_DENY_EVM.has(normalizeEvm(address));
}

export function isSolanaAddress(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value.trim());
}

export function isBtcAddress(value: string): boolean {
  const v = value.trim();
  return /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,74}$/.test(v);
}

export type WatchedToken = {
  symbol: string;
  address: `0x${string}`;
  decimals: number;
  weiPerWhole?: bigint;
};

export type WatchedSpender = {
  id: string;
  address: `0x${string}`;
  label: string;
};

export const WATCHED_TOKENS: WatchedToken[] = [
  { symbol: "WETH", address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18, weiPerWhole: 10n ** 18n },
  { symbol: "USDC", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
  { symbol: "USDT", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
  { symbol: "DAI", address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18 },
];

export const WATCHED_SPENDERS: WatchedSpender[] = [
  { id: "uni-v2", address: "0x7a250d5630B4cF539739dFF2C5dAcb4c659F2488", label: "Uniswap V2 Router" },
  { id: "uni-v3", address: "0xE592427A0AEce92De3Edee1F18E0157C05861564", label: "Uniswap V3 Router" },
  { id: "uni-universal", address: "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD", label: "Uniswap Universal Router" },
  { id: "permit2", address: "0x000000000022D473030F116dDEE9F6B43aC78BA3", label: "Permit2" },
  { id: "zksync-diamond", address: "0x32400084C286CF3E17e7B677ea9583e60c1ace52", label: "zkSync Era Diamond" },
  { id: "wormhole-token", address: "0x3ee18B2214AFF97000D974cf647E7C347E8fa585", label: "Wormhole Token Bridge" },
];

export type MaxScannerKind =
  | "failed_tx_refund"
  | "unused_l2_bridge"
  | "unclaimed_withdrawal"
  | "stuck_allowance"
  | "forgotten_test_send"
  | "solana_rent_exempt"
  | "leftover_erc20";

export type MaxFinding = {
  id: string;
  scanner: MaxScannerKind;
  chain: DustChain;
  from: string;
  to: string;
  role: AddressRole;
  amountAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
  unit: "wei" | "lamport" | "sat" | "allowance";
  action: SweepAction;
  executable: boolean;
  profitable: boolean;
  blocker?: string;
  detail: string;
};

function finding(
  partial: Omit<MaxFinding, "netAtomic" | "profitable" | "executable"> & { executable?: boolean },
): MaxFinding {
  const net = partial.amountAtomic - partial.feeAtomic;
  const securityOnly = partial.unit === "allowance";
  return {
    ...partial,
    netAtomic: net,
    profitable: !securityOnly && isAboveEconomicFloor(partial.amountAtomic, partial.feeAtomic),
    executable: partial.executable ?? false,
  };
}

export function extraOwnedEvmFromHits(hits: OwnedAddressHit[]): string[] {
  const seed = new Set(SEED_OWNED_EVM.map((a) => normalizeEvm(a)));
  const out: string[] = [];
  for (const hit of hits) {
    if (hit.kind !== "evm") continue;
    const n = normalizeEvm(hit.address);
    if (seed.has(n) || isProtocolDeniedEvm(n) || isBitcoinGenesisAddress(hit.address)) continue;
    if (!out.some((a) => normalizeEvm(a) === n)) out.push(hit.address);
  }
  return out;
}

export function extraOwnedSolanaFromHits(hits: OwnedAddressHit[]): string[] {
  return hits
    .filter((h) => h.kind === "solana" && h.address !== SOLANA_DEPLOY_WALLET)
    .map((h) => h.address);
}

/**
 * Extract owned wallets from SKYNT export + treasure artifacts.
 * Protocol contracts, zero address, and Bitcoin genesis are refused.
 */
export function extractOwnedAddressesFromArtifacts(
  artifacts: unknown[],
  skyntExport?: unknown,
): OwnedAddressHit[] {
  const hits: OwnedAddressHit[] = [
    ...SEED_OWNED_EVM.map((address) => ({ address, kind: "evm" as const, source: "seed" as const })),
    ...SEED_OWNED_SOLANA.map((address) => ({ address, kind: "solana" as const, source: "seed" as const })),
    ...SEED_OWNED_BTC.map((address) => ({ address, kind: "bitcoin" as const, source: "seed" as const })),
  ];

  const seen = new Set(hits.map((h) => `${h.kind}:${h.kind === "evm" ? normalizeEvm(h.address) : h.address}`));

  const push = (address: string, kind: OwnedAddressHit["kind"], source: OwnedAddressHit["source"]) => {
    if (isBitcoinGenesisAddress(address) || address.trim() === BITCOIN_GENESIS_ADDRESS) return;
    if (kind === "evm") {
      if (!isEvmAddress(address) || isProtocolDeniedEvm(address)) return;
      const key = `evm:${normalizeEvm(address)}`;
      if (seen.has(key)) return;
      seen.add(key);
      hits.push({ address, kind, source });
      return;
    }
    if (kind === "solana") {
      if (!isSolanaAddress(address) || address === BITCOIN_GENESIS_ADDRESS) return;
      const key = `solana:${address}`;
      if (seen.has(key)) return;
      seen.add(key);
      hits.push({ address, kind, source });
      return;
    }
    if (!isBtcAddress(address)) return;
    if (!(SEED_OWNED_BTC as readonly string[]).includes(address)) return;
    const key = `bitcoin:${address}`;
    if (seen.has(key)) return;
    seen.add(key);
    hits.push({ address, kind, source });
  };

  const walkSkynt = (value: unknown, key = ""): void => {
    if (value == null) return;
    if (typeof value === "string") {
      const k = key.toLowerCase();
      if (SKYNT_EXPORT_KEYS.has(k) || TREASURE_WALLET_KEYS.has(k) || k === "address") {
        if (isEvmAddress(value)) push(value, "evm", "skynt-export");
        else if (isSolanaAddress(value) && !isBtcAddress(value)) push(value, "solana", "skynt-export");
      }
      return;
    }
    if (Array.isArray(value)) {
      if (key.toLowerCase() === "receiving") {
        for (const item of value) {
          if (typeof item === "string" && isEvmAddress(item)) push(item, "evm", "skynt-export");
          if (typeof item === "string" && isSolanaAddress(item) && !isBtcAddress(item)) {
            push(item, "solana", "skynt-export");
          }
        }
      } else {
        for (const item of value) walkSkynt(item, key);
      }
      return;
    }
    if (typeof value === "object") {
      if (key.toLowerCase() === "address_history") {
        for (const addr of Object.keys(value as object)) {
          if (isEvmAddress(addr)) push(addr, "evm", "skynt-export");
        }
      }
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        walkSkynt(v, k);
      }
    }
  };

  const walkTreasure = (value: unknown, key = ""): void => {
    if (value == null) return;
    if (typeof value === "string") {
      const k = key.toLowerCase();
      if (TREASURE_WALLET_KEYS.has(k)) {
        if (isEvmAddress(value) && (SEED_OWNED_EVM.map((a) => normalizeEvm(a)).includes(normalizeEvm(value)) || !isProtocolDeniedEvm(value))) {
          /* only seed-labeled wallet fields — dest_wallet / signer / vault etc. */
          if (isEvmAddress(value) && !isProtocolDeniedEvm(value)) push(value, "evm", "treasure-artifact");
        }
        if (isSolanaAddress(value) && !isBtcAddress(value)) push(value, "solana", "treasure-artifact");
        if (isBtcAddress(value)) push(value, "bitcoin", "treasure-artifact");
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walkTreasure(item, key);
      return;
    }
    if (typeof value === "object") {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        walkTreasure(v, k);
      }
    }
  };

  if (skyntExport) walkSkynt(skyntExport);
  for (const art of artifacts) walkTreasure(art);
  return hits;
}

export function documentedAddressesMax(input: {
  solanaDeploy?: string | null;
  operatorSigner?: string | null;
  extraOwnedEvm?: readonly string[];
  extraOwnedSolana?: readonly string[];
  includeUnusedL2s?: boolean;
} = {}): DocumentedAddress[] {
  const extraSol = [
    ...(input.extraOwnedSolana ?? []),
    ...(input.solanaDeploy && isOwnedSolanaAddress(input.solanaDeploy, input.extraOwnedSolana ?? [])
      ? [input.solanaDeploy]
      : []),
  ];
  const base = documentedAddresses({
    solanaDeploy: extraSol[0] ?? SOLANA_DEPLOY_WALLET,
    operatorSigner: input.operatorSigner,
    extraOwnedEvm: input.extraOwnedEvm,
  });

  const evmOwners = new Map<string, { address: string; role: AddressRole }>();
  for (const row of base) {
    if (!isEvmDustChain(row.chain)) continue;
    evmOwners.set(normalizeEvm(row.address), { address: row.address, role: row.role });
  }
  for (const extra of input.extraOwnedEvm ?? []) {
    if (isEvmAddress(extra) && !isProtocolDeniedEvm(extra)) {
      evmOwners.set(normalizeEvm(extra), {
        address: extra,
        role: ownedEvmRole(extra),
      });
    }
  }

  if (input.includeUnusedL2s !== false) {
    const seen = new Set(base.map((a) => `${a.chain}:${a.chain === "ethereum" || isEvmDustChain(a.chain) ? normalizeEvm(a.address) : a.address}`));
    for (const net of MAX_L2_NETWORKS) {
      if (net.id === "zksync") continue; /* already in base */
      for (const owner of evmOwners.values()) {
        const key = `${net.id}:${normalizeEvm(owner.address)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const short = normalizeEvm(owner.address).slice(2, 10);
        base.push({
          id: `${owner.role}-${net.id}-${short}`,
          chain: net.id,
          address: owner.address,
          role: owner.role,
          sweepable: true,
          reason: `Unused ${net.label} leftover — consolidate to vault when value > sweep fee`,
        });
      }
    }
  }

  return base;
}

function ownedEvmRole(address: string): AddressRole {
  const n = normalizeEvm(address);
  if (n === normalizeEvm(TREASURE_VAULT)) return "treasure_vault";
  if (n === normalizeEvm(SKYNT_PORTFOLIO)) return "skynt_portfolio";
  if (n === normalizeEvm(OPERATOR_EVM)) return "operator_signer";
  return "skynt_export";
}

export function uniqueDocumentedAddressCount(addrs: DocumentedAddress[]): {
  slots: number;
  uniqueEvm: number;
  uniqueSolana: number;
  uniqueBtcSweepable: number;
  genesisInventoryOnly: number;
} {
  const evm = new Set<string>();
  const sol = new Set<string>();
  let btcSweep = 0;
  let genesis = 0;
  for (const a of addrs) {
    if (isEvmDustChain(a.chain)) evm.add(normalizeEvm(a.address));
    else if (a.chain === "solana") sol.add(a.address);
    else if (a.chain === "bitcoin" && isBitcoinGenesisAddress(a.address)) genesis += 1;
    else if (a.chain === "bitcoin" && a.sweepable) btcSweep += 1;
  }
  return {
    slots: addrs.length,
    uniqueEvm: evm.size,
    uniqueSolana: sol.size,
    uniqueBtcSweepable: btcSweep,
    genesisInventoryOnly: genesis,
  };
}

export function scanFailedTxRefunds(
  rows: Array<{ address: string; role: AddressRole; wei: bigint; failedTxCount?: number }>,
  gasPriceWei: bigint,
  extraOwned: readonly string[] = [],
): MaxFinding[] {
  const fee = evmTransferCostWei(gasPriceWei, ENGINE_GAS.l1Transfer);
  return rows.map((row) => {
    if (!isAllowedEvmSweepSource(row.address, null, extraOwned)) {
      return finding({
        id: `refund-stranger-${normalizeEvm(row.address).slice(2, 10)}`,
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
        detail: "Never sweep third-party failed-tx refunds",
      });
    }
    if (row.role === "treasure_vault") {
      return finding({
        id: "refund-vault-retain",
        scanner: "failed_tx_refund",
        chain: "ethereum",
        from: row.address,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: row.wei,
        feeAtomic: 0n,
        unit: "wei",
        action: "retain",
        detail: "Vault is the consolidate destination — leftover refunds stay as engine capital",
      });
    }
    const note = row.failedTxCount
      ? `${row.failedTxCount} failed tx(s); unused-gas refunds sit on the sender`
      : "Leftover sender wei (failed-tx refunds / forgotten test sends)";
    const collect = isAboveEconomicFloor(row.wei, fee);
    return finding({
      id: `refund-${row.role}-${normalizeEvm(row.address).slice(2, 10)}`,
      scanner: "failed_tx_refund",
      chain: "ethereum",
      from: row.address,
      to: TREASURE_VAULT,
      role: row.role,
      amountAtomic: row.wei,
      feeAtomic: row.wei > 0n ? fee : 0n,
      unit: "wei",
      action: collect ? "consolidate_to_vault" : row.wei > 0n ? "skip" : "skip",
      blocker: row.wei > 0n && !collect ? "value_lte_sweep_fee" : undefined,
      detail: `${note}. Economic floor: collect any amount > ${fee} wei.`,
    });
  });
}

export function scanUnusedL2Bridges(
  rows: Array<{ address: string; role: AddressRole; chain: EvmDustChain; wei: bigint }>,
  gasPriceWei: bigint,
  extraOwned: readonly string[] = [],
): MaxFinding[] {
  return rows.map((row) => {
    const fee =
      row.chain === "zksync"
        ? evmTransferCostWei(gasPriceWei, ENGINE_GAS.zkWithdrawL2)
        : evmTransferCostWei(gasPriceWei, ENGINE_GAS.l1Transfer);
    if (!isAllowedEvmSweepSource(row.address, null, extraOwned)) {
      return finding({
        id: `l2-stranger-${row.chain}`,
        scanner: "unused_l2_bridge",
        chain: row.chain,
        from: row.address,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: 0n,
        feeAtomic: 0n,
        unit: "wei",
        action: "skip",
        blocker: "stranger_wallet_refused",
        detail: "Never withdraw third-party L2 balances",
      });
    }
    const withdraw = row.role === "treasure_vault" && row.chain !== "ethereum";
    const collect = isAboveEconomicFloor(row.wei, fee);
    return finding({
      id: `l2-${row.chain}-${row.role}-${normalizeEvm(row.address).slice(2, 10)}`,
      scanner: "unused_l2_bridge",
      chain: row.chain,
      from: row.address,
      to: TREASURE_VAULT,
      role: row.role,
      amountAtomic: row.wei,
      feeAtomic: row.wei > 0n ? fee : 0n,
      unit: "wei",
      action: collect ? (withdraw ? "withdraw_l2" : "consolidate_to_vault") : row.wei > 0n ? "skip" : "skip",
      blocker: row.wei > 0n && !collect ? "value_lte_sweep_fee" : undefined,
      detail: `${row.chain} leftover ${row.wei} wei — ${withdraw ? "withdraw toward L1 vault" : "consolidate to vault"} when value > fee`,
    });
  });
}

export function scanUnclaimedWithdrawals(
  rows: Array<{
    address: string;
    role: AddressRole;
    unclaimedWei: bigint;
    proofReady?: boolean;
  }>,
  l1GasPriceWei: bigint,
  extraOwned: readonly string[] = [],
): MaxFinding[] {
  const fee = evmTransferCostWei(l1GasPriceWei, ENGINE_GAS.zkWithdrawL1Finalize);
  return rows
    .filter((r) => r.unclaimedWei > 0n)
    .map((row) => {
      if (!isAllowedEvmSweepSource(row.address, null, extraOwned)) {
        return finding({
          id: "unclaimed-stranger",
          scanner: "unclaimed_withdrawal",
          chain: "ethereum",
          from: row.address,
          to: TREASURE_VAULT,
          role: row.role,
          amountAtomic: 0n,
          feeAtomic: 0n,
          unit: "wei",
          action: "skip",
          blocker: "stranger_wallet_refused",
          detail: "Never claim third-party withdrawals",
        });
      }
      const collect = isAboveEconomicFloor(row.unclaimedWei, fee);
      return finding({
        id: `unclaimed-${row.role}`,
        scanner: "unclaimed_withdrawal",
        chain: "ethereum",
        from: row.address,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: row.unclaimedWei,
        feeAtomic: fee,
        unit: "wei",
        action: row.proofReady && collect ? "claim_l1_withdrawal" : "inventory_only",
        blocker: row.proofReady
          ? collect
            ? undefined
            : "value_lte_sweep_fee"
          : "unclaimed_withdrawal_needs_merkle_proof",
        detail: `Unclaimed L2→L1 withdrawal ${row.unclaimedWei} wei (finalize only with proof; never invent 137 ETH)`,
      });
    });
}

export function scanStuckAllowances(
  rows: Array<{
    owner: string;
    role: AddressRole;
    token: WatchedToken;
    spender: WatchedSpender;
    allowance: bigint;
  }>,
  gasPriceWei: bigint,
  extraOwned: readonly string[] = [],
): MaxFinding[] {
  const fee = evmTransferCostWei(gasPriceWei, ENGINE_GAS.l1Approve);
  return rows.map((row) => {
    if (!isAllowedEvmSweepSource(row.owner, null, extraOwned)) {
      return finding({
        id: `allow-stranger-${row.token.symbol}`,
        scanner: "stuck_allowance",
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
    return finding({
      id: `allow-${row.role}-${row.token.symbol}-${row.spender.id}`,
      scanner: "stuck_allowance",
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
        ? `Stuck ${row.token.symbol} allowance to ${row.spender.label} — security revoke, not profit`
        : `No ${row.token.symbol} allowance to ${row.spender.label}`,
    });
  });
}

export function scanLeftoverErc20(
  rows: Array<{
    owner: string;
    role: AddressRole;
    token: WatchedToken;
    amountAtomic: bigint;
  }>,
  gasPriceWei: bigint,
  extraOwned: readonly string[] = [],
): MaxFinding[] {
  const fee = evmTransferCostWei(gasPriceWei, ENGINE_GAS.l1Erc20Transfer);
  return rows.map((row) => {
    if (!isAllowedEvmSweepSource(row.owner, null, extraOwned)) {
      return finding({
        id: `erc20-stranger-${row.token.symbol}`,
        scanner: "leftover_erc20",
        chain: "ethereum",
        from: row.owner,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: 0n,
        feeAtomic: 0n,
        unit: "wei",
        action: "skip",
        blocker: "stranger_wallet_refused",
        detail: "Never sweep third-party ERC-20",
      });
    }
    if (row.role === "treasure_vault") {
      return finding({
        id: `erc20-vault-${row.token.symbol}`,
        scanner: "leftover_erc20",
        chain: "ethereum",
        from: row.owner,
        to: TREASURE_VAULT,
        role: row.role,
        amountAtomic: row.amountAtomic,
        feeAtomic: 0n,
        unit: "wei",
        action: "retain",
        detail: `Vault ${row.token.symbol} leftover retained as engine capital`,
      });
    }
    const weiEquiv =
      row.token.weiPerWhole != null
        ? (row.amountAtomic * row.token.weiPerWhole) / 10n ** BigInt(row.token.decimals)
        : 0n;
    const priced = row.token.weiPerWhole != null;
    const collect = priced && isAboveEconomicFloor(weiEquiv, fee);
    return finding({
      id: `erc20-${row.token.symbol}-${row.role}`,
      scanner: "leftover_erc20",
      chain: "ethereum",
      from: row.owner,
      to: TREASURE_VAULT,
      role: row.role,
      amountAtomic: priced ? weiEquiv : row.amountAtomic,
      feeAtomic: row.amountAtomic > 0n ? fee : 0n,
      unit: priced ? "wei" : "allowance",
      action: collect ? "transfer_erc20" : row.amountAtomic > 0n ? "inventory_only" : "skip",
      blocker: !priced && row.amountAtomic > 0n
        ? "no_honest_wei_price"
        : priced && row.amountAtomic > 0n && !collect
          ? "value_lte_sweep_fee"
          : undefined,
      detail: priced
        ? `Leftover ${row.token.symbol} ≈ ${weiEquiv} wei-equiv — transfer if > ERC-20 fee`
        : `Leftover ${row.token.symbol} ${row.amountAtomic} raw — no ETH oracle, inventory only`,
    });
  });
}

export function scanSolanaRentLeftovers(
  atas: Array<{ pubkey: string; owner: string; mint: string; amount: bigint; lamports: bigint }>,
  feeLamports: bigint,
  extraOwned: readonly string[] = [],
): MaxFinding[] {
  const fee = feeLamports > 0n ? feeLamports : ENGINE_GAS.solanaTxFeeLamports;
  return atas.map((ata, i) => {
    if (!isOwnedSolanaAddress(ata.owner, extraOwned)) {
      return finding({
        id: `rent-stranger-${i}`,
        scanner: "solana_rent_exempt",
        chain: "solana",
        from: ata.pubkey,
        to: SOLANA_DEPLOY_WALLET,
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
    const collect = empty && isAboveEconomicFloor(reclaim, fee);
    return finding({
      id: `rent-${ata.pubkey.slice(0, 8)}`,
      scanner: "solana_rent_exempt",
      chain: "solana",
      from: ata.pubkey,
      to: SOLANA_DEPLOY_WALLET,
      role: "solana_deploy",
      amountAtomic: reclaim,
      feeAtomic: empty && reclaim > 0n ? fee : 0n,
      unit: "lamport",
      action: collect ? "close_ata" : empty ? "skip" : "inventory_only",
      blocker: empty && reclaim > 0n && !collect ? "value_lte_sweep_fee" : empty ? undefined : "ata_not_empty",
      detail: empty
        ? `Empty ATA ${ata.pubkey} holds ${reclaim} lamports rent (mint ${ata.mint})`
        : `ATA ${ata.pubkey} still holds ${ata.amount} tokens`,
    });
  });
}

export function findingsToSweepSteps(findings: MaxFinding[]): SweepStep[] {
  return findings.map((f) => ({
    id: f.id,
    chain: f.chain,
    from: f.from,
    to: f.to,
    amountAtomic: f.amountAtomic,
    feeAtomic: f.feeAtomic,
    netAtomic: f.netAtomic,
    action: f.action,
    executable: f.executable,
    blocker: f.blocker,
  }));
}

export function applyMaxExecutionGates(
  findings: MaxFinding[],
  opts: {
    live: boolean;
    signerAddress?: string | null;
    extraOwnedEvm?: readonly string[];
  },
): MaxFinding[] {
  return findings.map((f) => {
    if (f.action === "skip" || f.action === "retain" || f.action === "inventory_only") {
      return { ...f, executable: false };
    }
    if (!opts.live) {
      return { ...f, executable: false, blocker: f.blocker ?? "dry_run_default" };
    }
    if (f.chain === "solana" || f.chain === "bitcoin") {
      return { ...f, executable: false, blocker: f.blocker ?? "auto_broadcast_disabled_fail_closed" };
    }
    if (f.action === "revoke_allowance") {
      return { ...f, executable: false, blocker: f.blocker ?? "revoke_costs_gas_no_refund" };
    }
    const signer = opts.signerAddress;
    const owns =
      !!signer &&
      isEvmAddress(signer) &&
      normalizeEvm(f.from) === normalizeEvm(signer) &&
      isAllowedEvmSweepSource(f.from, signer, opts.extraOwnedEvm);
    if (!owns) {
      return { ...f, executable: false, blocker: f.blocker ?? "signer_does_not_own_source" };
    }
    return { ...f, executable: f.profitable && !f.blocker };
  });
}

export { EVM_DUST_CHAINS };
