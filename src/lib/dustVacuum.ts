/**
 * Fail-closed dust / leftover-fee vacuum — inventory documented vaults only.
 *
 * Never invents 137 ETH. Never sweeps third-party wallets.
 * Bitcoin genesis coinbase is attestation-only (Satoshi / historic).
 */

import {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  MAINNET_MIN_PROGRAM_SOL,
  SOL_USD_ORACLE,
  TREASURE_VAULT,
} from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { BITCOIN_GENESIS_ADDRESS } from "./skyntProvenance";

export const ETHEREUM_RPC_DEFAULT = "https://ethereum.publicnode.com";
export const ZKSYNC_RPC_DEFAULT = "https://mainnet.era.zksync.io";
export const SOLANA_RPC_DEFAULT = "https://api.mainnet-beta.solana.com";
export const BTC_UTXO_API_DEFAULT = "https://mempool.space/api";

export const DUST_VACUUM_STATUS_PATH = "/treasure/dust-vacuum-status.json";

export const SKYNT_PORTFOLIO = SKYNT_SOURCE_WALLET;
/** Solana-derived secp256k1 operator (documented mainnet signer). */
export const OPERATOR_EVM = "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";
export const SOLANA_DEPLOY_WALLET = "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt";
export const BTC_ATTESTATION_TAPROOT = "bc1pql83shz0m4znewzk82u2k5mdgeh94r3c8ks9ws00m4dm26qnjvyq0prk4n";
export const BTC_CLAIM_VAULT = "bc1qje303rflvf855ap74egk0wgmtuumfvxg73agal";
export const BTC_SPECTRAL_PAYOUT = "bc1qxtahdr77cwsp7pp48877ucwj6tlx2a3u9e437y";

/**
 * Max-allowable dust floor: no 0.0001 ETH cutoff.
 * Collect ANY amount whose value is strictly greater than the live sweep fee.
 */
export const MIN_DUST_WEI = 0n;
export const ARBITRARY_DUST_CUTOFF_WEI = null;
export const VACUUM_INTERVAL_MS_DEFAULT = 60_000;
export const VACUUM_INTERVAL_MS_MAX = 900_000;

/** Conservative engine gas units — multiplied by live quotes, never used as balances. */
export const ENGINE_GAS = {
  l1Transfer: 21_000n,
  l1Claim: 180_000n,
  l1Deploy: 1_200_000n,
  l1Approve: 46_000n,
  l1Erc20Transfer: 65_000n,
  zkTransfer: 100_000n,
  zkWithdrawL2: 250_000n,
  /** Finalize on L1 is the expensive half of a zkSync withdraw. */
  zkWithdrawL1Finalize: 150_000n,
  solanaTxFeeLamports: 5_000n,
  solanaAtaRentLamports: 2_039_280n,
  solanaDeployLamports: BigInt(MAINNET_MIN_PROGRAM_SOL) * 1_000_000_000n,
  btcSweepVbytesPerInput: 68n,
  btcSweepVbytesBase: 78n,
} as const;

export const EVM_DUST_CHAINS = [
  "ethereum",
  "zksync",
  "arbitrum",
  "optimism",
  "base",
  "polygon",
  "linea",
  "scroll",
  "blast",
] as const;
export type EvmDustChain = (typeof EVM_DUST_CHAINS)[number];
export type ProfitVerdict = "PROFITABLE" | "BREAK-EVEN" | "UNPROFITABLE";
export type DustChain = EvmDustChain | "bitcoin" | "solana";
export type SweepAction =
  | "consolidate_to_vault"
  | "fund_signer_gas"
  | "withdraw_l2"
  | "claim_l1_withdrawal"
  | "transfer_erc20"
  | "revoke_allowance"
  | "close_ata"
  | "retain"
  | "inventory_only"
  | "skip";

export type AddressRole =
  | "treasure_vault"
  | "skynt_portfolio"
  | "operator_signer"
  | "solana_deploy"
  | "btc_genesis_attestation"
  | "btc_taproot_attestation"
  | "btc_claim_vault"
  | "btc_spectral_payout"
  | "skynt_export"
  | "treasure_artifact";

export type DocumentedAddress = {
  id: string;
  chain: DustChain;
  address: string;
  role: AddressRole;
  sweepable: boolean;
  reason: string;
};

export type DustLot = {
  id: string;
  chain: DustChain;
  address: string;
  role: AddressRole;
  amountAtomic: bigint;
  unit: "wei" | "sat" | "lamport";
  sweepable: boolean;
  skipReason?: string;
};

export type SweepStep = {
  id: string;
  chain: DustChain;
  from: string;
  to: string;
  amountAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
  action: SweepAction;
  executable: boolean;
  blocker?: string;
};

export type GasQuotes = {
  l1WeiPerGas: bigint;
  zkWeiPerGas: bigint;
  solanaFeeLamports: bigint;
  btcSatPerVbyte: bigint;
};

export type EngineCoverage = {
  l1Claim: boolean;
  l1Deploy: boolean;
  zkWithdraw: boolean;
  solanaDeploy: boolean;
};

export type ProfitTestResult = {
  verdict: ProfitVerdict;
  sweepableWei: bigint;
  sweepCostWei: bigint;
  netWei: bigint;
  sweepableLamports: bigint;
  sweepCostLamports: bigint;
  netLamports: bigint;
  sweepableSats: bigint;
  unsweepableSats: bigint;
  canFundCanonicalBooty: boolean;
  canFundEngineGas: boolean;
  coverage: EngineCoverage;
  estimatedGas: {
    l1TransferWei: string;
    l1ClaimWei: string;
    l1DeployWei: string;
    zkWithdrawWei: string;
    solanaDeployLamports: string;
    solanaDeployWeiEquiv: string;
    btcSweepFeeSats: string;
  };
  blockers: string[];
};

export type DustVacuumMaxLimit = {
  dustThreshold: "value_gt_sweep_fee";
  minDustWei: "0";
  arbitraryCutoffWei: null;
  watchIntervalMs: number;
  watchBackoffOn429: true;
  liveFlags: ["VACUUM_LIVE=1", "SWEEP=1"];
  dryRunDefault: true;
  consolidateToVault: true;
  scanners: string[];
  l2Networks: string[];
  ownFundsOnly: true;
  bitcoinGenesisSweepable: false;
};

export type DustVacuumStatus = {
  kind: "dust-vacuum-status";
  version: "1.2.0";
  updatedAt: string;
  mode: "status" | "dry-run" | "sweep" | "watch";
  maxLimit: DustVacuumMaxLimit;
  rpc: {
    ethereum: string;
    zksync: string;
    solana: string;
    bitcoin: string;
  };
  addressesScanned: Array<{
    id: string;
    chain: DustChain;
    address: string;
    role: AddressRole;
    sweepable: boolean;
  }>;
  dustFound: Array<{
    id: string;
    chain: DustChain;
    address: string;
    role: AddressRole;
    amountAtomic: string;
    unit: DustLot["unit"];
    display: string;
    sweepable: boolean;
    skipReason?: string;
  }>;
  sweepPlan: Array<{
    id: string;
    chain: DustChain;
    from: string;
    to: string;
    amountAtomic: string;
    feeAtomic: string;
    netAtomic: string;
    action: SweepAction;
    executable: boolean;
    blocker?: string;
  }>;
  estimatedGas: ProfitTestResult["estimatedGas"];
  netProfit: {
    wei: string;
    eth: number;
    lamports: string;
    sats: string;
    canBeNegative: true;
  };
  verdict: ProfitVerdict;
  engine: {
    canonicalBootyEth: number;
    canFundCanonicalBooty: boolean;
    canFundEngineGas: boolean;
    coverage: EngineCoverage;
    note: string;
  };
  signer: {
    present: boolean;
    address: string | null;
    source: string | null;
    matchesSkyntPortfolio: boolean;
    matchesTreasureVault: boolean;
  };
  broadcasts?: Array<{ id: string; txHash: string; chain: DustChain }>;
  blockers: string[];
};

/** Exact 137.190325 ETH in wei — avoid `n * 1e18` float rounding. */
export function canonicalBootyWei(): bigint {
  return 137_190_325n * 1_000_000_000_000n;
}

export function normalizeEvm(address: string): string {
  return address.trim().toLowerCase();
}

export function isEvmAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

const ALLOWED_EVM_SOURCES = new Set([
  normalizeEvm(TREASURE_VAULT),
  normalizeEvm(SKYNT_PORTFOLIO),
  normalizeEvm(OPERATOR_EVM),
]);

const ALLOWED_EVM_DESTS = new Set([
  normalizeEvm(TREASURE_VAULT),
]);

export function isEvmDustChain(chain: DustChain): chain is EvmDustChain {
  return (EVM_DUST_CHAINS as readonly string[]).includes(chain);
}

/** Dynamic economic floor — no 0.0001 / reserve withhold. */
export function isAboveEconomicFloor(valueAtomic: bigint, feeAtomic: bigint): boolean {
  if (valueAtomic <= MIN_DUST_WEI) return false;
  return valueAtomic > feeAtomic;
}

export function isLiveBroadcastEnabled(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  const live = env.VACUUM_LIVE;
  const sweep = env.SWEEP;
  return live === "1" || live === "true" || sweep === "1" || sweep === "true";
}

export function watchIntervalMs(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): number {
  const raw = Number(env.VACUUM_INTERVAL_MS ?? VACUUM_INTERVAL_MS_DEFAULT);
  if (!Number.isFinite(raw) || raw < 1_000) return VACUUM_INTERVAL_MS_DEFAULT;
  return Math.floor(raw);
}

/** Reset to base on success; double on HTTP 429, capped. */
export function nextWatchBackoffMs(
  currentMs: number,
  httpStatus: number,
  baseMs = VACUUM_INTERVAL_MS_DEFAULT,
): number {
  const base = baseMs < 1_000 ? VACUUM_INTERVAL_MS_DEFAULT : baseMs;
  if (httpStatus === 429) {
    const from = currentMs > 0 ? currentMs : base;
    return Math.min(from * 2, VACUUM_INTERVAL_MS_MAX);
  }
  return base;
}

export function ownedEvmAllowlist(extraOwned: readonly string[] = []): Set<string> {
  const set = new Set(ALLOWED_EVM_SOURCES);
  for (const addr of extraOwned) {
    if (isEvmAddress(addr)) set.add(normalizeEvm(addr));
  }
  return set;
}

export function isAllowedEvmSweepSource(
  address: string,
  operatorSigner?: string | null,
  extraOwned?: readonly string[],
): boolean {
  const n = normalizeEvm(address);
  if (ownedEvmAllowlist(extraOwned).has(n)) return true;
  if (operatorSigner && isEvmAddress(operatorSigner) && n === normalizeEvm(operatorSigner)) return true;
  return false;
}

export function isAllowedEvmSweepDest(address: string, operatorSigner?: string | null): boolean {
  const n = normalizeEvm(address);
  if (ALLOWED_EVM_DESTS.has(n)) return true;
  if (operatorSigner && isEvmAddress(operatorSigner) && n === normalizeEvm(operatorSigner)) return true;
  return false;
}

export function isBitcoinGenesisAddress(address: string): boolean {
  return address.trim() === BITCOIN_GENESIS_ADDRESS;
}

export function isOwnedSolanaAddress(address: string, extraOwned: readonly string[] = []): boolean {
  const a = address.trim();
  if (a === SOLANA_DEPLOY_WALLET) return true;
  return extraOwned.includes(a);
}

export function documentedAddresses(input: {
  solanaDeploy?: string | null;
  operatorSigner?: string | null;
  extraOwnedEvm?: readonly string[];
} = {}): DocumentedAddress[] {
  const list: DocumentedAddress[] = [
    {
      id: "vault-l1",
      chain: "ethereum",
      address: TREASURE_VAULT,
      role: "treasure_vault",
      sweepable: true,
      reason: "Leftover vault wei — consolidate or fund-signer-gas",
    },
    {
      id: "vault-zksync",
      chain: "zksync",
      address: TREASURE_VAULT,
      role: "treasure_vault",
      sweepable: true,
      reason: "Leftover zkSync vault wei — withdraw / consolidate",
    },
    {
      id: "skynt-l1",
      chain: "ethereum",
      address: SKYNT_PORTFOLIO,
      role: "skynt_portfolio",
      sweepable: true,
      reason: "SKYNT portfolio leftover wei — consolidate-to-vault",
    },
    {
      id: "skynt-zksync",
      chain: "zksync",
      address: SKYNT_PORTFOLIO,
      role: "skynt_portfolio",
      sweepable: true,
      reason: "SKYNT portfolio leftover on zkSync — consolidate-to-vault",
    },
    {
      id: "btc-genesis",
      chain: "bitcoin",
      address: BITCOIN_GENESIS_ADDRESS,
      role: "btc_genesis_attestation",
      sweepable: false,
      reason: "Historic Bitcoin genesis coinbase — third-party / attestation only. Never sweep.",
    },
    {
      id: "btc-taproot",
      chain: "bitcoin",
      address: BTC_ATTESTATION_TAPROOT,
      role: "btc_taproot_attestation",
      sweepable: true,
      reason: "Genesis attestation taproot — inventory; sweep only with operator BTC key",
    },
    {
      id: "btc-claim-vault",
      chain: "bitcoin",
      address: BTC_CLAIM_VAULT,
      role: "btc_claim_vault",
      sweepable: true,
      reason: "Documented stark-bridge BTC claim vault — inventory; sweep only with operator BTC key",
    },
    {
      id: "btc-spectral",
      chain: "bitcoin",
      address: BTC_SPECTRAL_PAYOUT,
      role: "btc_spectral_payout",
      sweepable: true,
      reason: "Documented spectral-proof payout — inventory; sweep only with operator BTC key",
    },
    {
      id: "sol-deploy",
      chain: "solana",
      address: SOLANA_DEPLOY_WALLET,
      role: "solana_deploy",
      sweepable: true,
      reason: "Solana deploy wallet leftover lamports / rent-exempt ATAs — retain or close when net-positive",
    },
    {
      id: "operator-signer-l1",
      chain: "ethereum",
      address: OPERATOR_EVM,
      role: "operator_signer",
      sweepable: true,
      reason: "Documented operator 0xf8F395CE… leftover wei — consolidate-to-vault when value > fee",
    },
    {
      id: "operator-signer-zksync",
      chain: "zksync",
      address: OPERATOR_EVM,
      role: "operator_signer",
      sweepable: true,
      reason: "Documented operator leftover on zkSync — consolidate-to-vault when value > fee",
    },
  ];

  const extraSol = input.solanaDeploy?.trim();
  if (extraSol && extraSol !== SOLANA_DEPLOY_WALLET && isOwnedSolanaAddress(extraSol)) {
    list.push({
      id: "sol-export",
      chain: "solana",
      address: extraSol,
      role: "solana_deploy",
      sweepable: true,
      reason: "Additional owned Solana address from SKYNT export / treasure artifacts",
    });
  }

  if (input.operatorSigner && isEvmAddress(input.operatorSigner)) {
    const n = normalizeEvm(input.operatorSigner);
    if (!ownedEvmAllowlist().has(n)) {
      list.push({
        id: "operator-extra-l1",
        chain: "ethereum",
        address: input.operatorSigner,
        role: "operator_signer",
        sweepable: true,
        reason: "Additional operator signer leftover wei — consolidate-to-vault when value > fee",
      });
      list.push({
        id: "operator-extra-zksync",
        chain: "zksync",
        address: input.operatorSigner,
        role: "operator_signer",
        sweepable: true,
        reason: "Additional operator signer leftover on zkSync",
      });
    }
  }

  const seen = new Set(list.filter((a) => a.chain !== "bitcoin" && a.chain !== "solana").map((a) => `${a.chain}:${normalizeEvm(a.address)}`));
  for (const extra of input.extraOwnedEvm ?? []) {
    if (!isEvmAddress(extra)) continue;
    const n = normalizeEvm(extra);
    if (ownedEvmAllowlist().has(n)) continue;
    const keyL1 = `ethereum:${n}`;
    if (seen.has(keyL1)) continue;
    seen.add(keyL1);
    list.push({
      id: `export-l1-${n.slice(2, 10)}`,
      chain: "ethereum",
      address: extra,
      role: "skynt_export",
      sweepable: true,
      reason: "Owned address from SKYNT export / public/treasure artifacts — own funds only",
    });
    list.push({
      id: `export-zksync-${n.slice(2, 10)}`,
      chain: "zksync",
      address: extra,
      role: "skynt_export",
      sweepable: true,
      reason: "Owned address leftover on zkSync from SKYNT export / treasure artifacts",
    });
  }

  return list;
}

export function weiToEthNumber(wei: bigint): number {
  const neg = wei < 0n;
  const abs = neg ? -wei : wei;
  const whole = abs / 1_000_000_000_000_000_000n;
  const frac = abs % 1_000_000_000_000_000_000n;
  const n = Number(whole) + Number(frac) / 1e18;
  return neg ? -n : n;
}

export function formatAtomic(amount: bigint, unit: DustLot["unit"]): string {
  if (unit === "wei") return `${weiToEthNumber(amount)} ETH`;
  if (unit === "sat") return `${Number(amount) / 1e8} BTC`;
  return `${Number(amount) / 1e9} SOL`;
}

export function evmTransferCostWei(gasPriceWei: bigint, gasLimit = ENGINE_GAS.l1Transfer): bigint {
  if (gasPriceWei < 0n) return 0n;
  return gasLimit * gasPriceWei;
}

export function btcSweepFeeSats(utxoCount: number, satPerVbyte: bigint): bigint {
  const inputs = BigInt(Math.max(0, utxoCount));
  const vbytes = ENGINE_GAS.btcSweepVbytesBase + ENGINE_GAS.btcSweepVbytesPerInput * inputs;
  return vbytes * (satPerVbyte < 0n ? 0n : satPerVbyte);
}

export function solDeployCostWeiEquiv(
  lamports = ENGINE_GAS.solanaDeployLamports,
  ethUsd = ETH_USD_ORACLE,
  solUsd = SOL_USD_ORACLE,
): bigint {
  const sol = Number(lamports) / 1e9;
  const eth = (sol * solUsd) / ethUsd;
  if (!Number.isFinite(eth) || eth <= 0) return 0n;
  return BigInt(Math.floor(eth * 1e18));
}

export function verdictFromNet(netWei: bigint, bandWei: bigint): ProfitVerdict {
  const band = bandWei < 0n ? 0n : bandWei;
  if (netWei > band) return "PROFITABLE";
  if (netWei < -band) return "UNPROFITABLE";
  return "BREAK-EVEN";
}

export function pickSweepDest(input: {
  role: AddressRole;
  vault: string;
  signer?: string | null;
  destMode?: "vault" | "signer";
}): string {
  const mode = input.destMode ?? "vault";
  if (mode === "signer" && input.signer && isEvmAddress(input.signer)) return input.signer;
  if (input.role === "treasure_vault" && input.signer && isEvmAddress(input.signer)) {
    return mode === "signer" ? input.signer : input.vault;
  }
  return input.vault;
}

export function planEvmSweep(input: {
  lot: DustLot;
  gasPriceWei: bigint;
  gasLimit: bigint;
  vault?: string;
  signer?: string | null;
  destMode?: "vault" | "signer";
  signerOwnsSource?: boolean;
  extraOwnedEvm?: readonly string[];
}): SweepStep {
  const vault = input.vault ?? TREASURE_VAULT;
  const dest = pickSweepDest({
    role: input.lot.role,
    vault,
    signer: input.signer,
    destMode: input.destMode,
  });
  const fee = evmTransferCostWei(input.gasPriceWei, input.gasLimit);
  const from = input.lot.address;

  if (!input.lot.sweepable) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
      action: "inventory_only",
      executable: false,
      blocker: input.lot.skipReason ?? "Address is not sweepable",
    };
  }

  if (!isAllowedEvmSweepSource(from, input.signer, input.extraOwnedEvm)) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
      action: "skip",
      executable: false,
      blocker: "Refuse: source is not a documented vault/SKYNT/deploy address",
    };
  }

  if (!isAllowedEvmSweepDest(dest, input.signer)) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: 0n,
      feeAtomic: fee,
      netAtomic: -fee,
      action: "skip",
      executable: false,
      blocker: "Refuse: destination is not vault or operator signer",
    };
  }

  if (input.lot.amountAtomic === 0n) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
      action: "skip",
      executable: false,
      blocker: "No leftover wei on this address",
    };
  }

  const sameAddr = normalizeEvm(from) === normalizeEvm(dest);
  if (sameAddr) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: input.lot.amountAtomic,
      feeAtomic: 0n,
      netAtomic: input.lot.amountAtomic,
      action: "retain",
      executable: false,
      blocker: "Already at destination — retain as engine capital (no sweep tx)",
    };
  }

  const net = input.lot.amountAtomic - fee;
  const owns = input.signerOwnsSource === true;
  const action: SweepAction =
    normalizeEvm(dest) === normalizeEvm(vault) ? "consolidate_to_vault" : "fund_signer_gas";

  if (!isAboveEconomicFloor(input.lot.amountAtomic, fee)) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: input.lot.amountAtomic,
      feeAtomic: fee,
      netAtomic: net,
      action,
      executable: false,
      blocker: `Dust ${formatAtomic(input.lot.amountAtomic, "wei")} ≤ sweep fee ${formatAtomic(fee, "wei")} (economic floor; no 0.0001 cutoff)`,
    };
  }

  if (!owns) {
    return {
      id: input.lot.id,
      chain: input.lot.chain,
      from,
      to: dest,
      amountAtomic: input.lot.amountAtomic,
      feeAtomic: fee,
      netAtomic: net,
      action,
      executable: false,
      blocker: "No signing key for this address — status/dry-run only",
    };
  }

  return {
    id: input.lot.id,
    chain: input.lot.chain,
    from,
    to: dest,
    amountAtomic: input.lot.amountAtomic,
    feeAtomic: fee,
    netAtomic: net,
    action,
    executable: true,
  };
}

export function planBtcSweep(input: {
  lot: DustLot;
  utxoCount: number;
  satPerVbyte: bigint;
  hasBtcKey?: boolean;
}): SweepStep {
  const fee = btcSweepFeeSats(input.utxoCount, input.satPerVbyte);
  if (isBitcoinGenesisAddress(input.lot.address) || !input.lot.sweepable) {
    return {
      id: input.lot.id,
      chain: "bitcoin",
      from: input.lot.address,
      to: "engine",
      amountAtomic: input.lot.amountAtomic,
      feeAtomic: 0n,
      netAtomic: 0n,
      action: "inventory_only",
      executable: false,
      blocker:
        input.lot.skipReason ??
        "Bitcoin genesis / attestation-only — never sweep third-party UTXOs",
    };
  }

  if (input.lot.amountAtomic === 0n) {
    return {
      id: input.lot.id,
      chain: "bitcoin",
      from: input.lot.address,
      to: "engine",
      amountAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
      action: "skip",
      executable: false,
      blocker: "No UTXOs on this documented BTC address",
    };
  }

  const net = input.lot.amountAtomic - fee;
  if (!isAboveEconomicFloor(input.lot.amountAtomic, fee)) {
    return {
      id: input.lot.id,
      chain: "bitcoin",
      from: input.lot.address,
      to: "engine",
      amountAtomic: input.lot.amountAtomic,
      feeAtomic: fee,
      netAtomic: net,
      action: "inventory_only",
      executable: false,
      blocker: `BTC dust ${input.lot.amountAtomic} sat ≤ sweep fee ${fee} sat (economic floor)`,
    };
  }

  return {
    id: input.lot.id,
    chain: "bitcoin",
    from: input.lot.address,
    to: "engine",
    amountAtomic: input.lot.amountAtomic,
    feeAtomic: fee,
    netAtomic: net,
    action: "inventory_only",
    executable: false,
    blocker: input.hasBtcKey
      ? "BTC key present but automatic BTC broadcast is disabled (fail-closed)"
      : "No BTC signer — UTXOs inventoried only; cannot pay EVM/Solana gas without an exchange",
  };
}

export function planSolSweep(input: {
  lot: DustLot;
  feeLamports?: bigint;
}): SweepStep {
  const fee = input.feeLamports ?? ENGINE_GAS.solanaTxFeeLamports;
  if (input.lot.amountAtomic === 0n) {
    return {
      id: input.lot.id,
      chain: "solana",
      from: input.lot.address,
      to: input.lot.address,
      amountAtomic: 0n,
      feeAtomic: 0n,
      netAtomic: 0n,
      action: "skip",
      executable: false,
      blocker: "No leftover lamports on deploy wallet",
    };
  }
  return {
    id: input.lot.id,
    chain: "solana",
    from: input.lot.address,
    to: input.lot.address,
    amountAtomic: input.lot.amountAtomic,
    feeAtomic: 0n,
    netAtomic: input.lot.amountAtomic,
    action: "retain",
    executable: false,
    blocker: `Already on Solana deploy wallet — retain ${formatAtomic(input.lot.amountAtomic, "lamport")} as engine capital (tx fee ${fee} lamports if moved)`,
  };
}

export function signerOwnsLot(lot: DustLot, signer?: string | null): boolean {
  if (!signer || !isEvmAddress(signer)) return false;
  if (lot.chain !== "ethereum" && lot.chain !== "zksync") return false;
  return normalizeEvm(lot.address) === normalizeEvm(signer);
}

export function evaluateProfitTest(input: {
  lots: DustLot[];
  steps: SweepStep[];
  quotes: GasQuotes;
  btcUtxoCount?: number;
}): ProfitTestResult {
  const blockers: string[] = [];

  let sweepableWei = 0n;
  let sweepCostWei = 0n;
  let sweepableLamports = 0n;
  let sweepCostLamports = 0n;
  let sweepableSats = 0n;
  let unsweepableSats = 0n;

  for (const lot of input.lots) {
    if (lot.unit === "wei") {
      if (lot.sweepable) sweepableWei += lot.amountAtomic;
    } else if (lot.unit === "lamport") {
      if (lot.sweepable) sweepableLamports += lot.amountAtomic;
    } else if (lot.unit === "sat") {
      if (lot.sweepable) sweepableSats += lot.amountAtomic;
      else unsweepableSats += lot.amountAtomic;
    }
  }

  for (const step of input.steps) {
    if (step.action === "revoke_allowance") continue;
    if (isEvmDustChain(step.chain)) {
      if (step.action !== "retain" && step.action !== "skip" && step.action !== "inventory_only") {
        sweepCostWei += step.feeAtomic;
      }
    } else if (step.chain === "solana" && step.action !== "retain" && step.action !== "skip") {
      sweepCostLamports += step.feeAtomic;
    }
  }

  const netWei = sweepableWei - sweepCostWei;
  const netLamports = sweepableLamports - sweepCostLamports;

  const l1TransferWei = evmTransferCostWei(input.quotes.l1WeiPerGas, ENGINE_GAS.l1Transfer);
  const l1ClaimWei = evmTransferCostWei(input.quotes.l1WeiPerGas, ENGINE_GAS.l1Claim);
  const l1DeployWei = evmTransferCostWei(input.quotes.l1WeiPerGas, ENGINE_GAS.l1Deploy);
  const zkWithdrawWei =
    evmTransferCostWei(input.quotes.zkWeiPerGas, ENGINE_GAS.zkWithdrawL2) +
    evmTransferCostWei(input.quotes.l1WeiPerGas, ENGINE_GAS.zkWithdrawL1Finalize);
  const solDeployLamports = ENGINE_GAS.solanaDeployLamports;
  const solDeployWeiEquiv = solDeployCostWeiEquiv(solDeployLamports);
  const btcFee = btcSweepFeeSats(input.btcUtxoCount ?? 0, input.quotes.btcSatPerVbyte);

  const remainingWei = netWei > 0n ? netWei : 0n;
  const coverage: EngineCoverage = {
    l1Claim: remainingWei >= l1ClaimWei && l1ClaimWei > 0n,
    l1Deploy: remainingWei >= l1DeployWei && l1DeployWei > 0n,
    zkWithdraw: remainingWei >= zkWithdrawWei && zkWithdrawWei > 0n,
    solanaDeploy: netLamports >= solDeployLamports,
  };

  const canFundEngineGas =
    coverage.l1Claim || coverage.l1Deploy || coverage.zkWithdraw || coverage.solanaDeploy;
  const canFundMinimalGas = remainingWei > l1TransferWei;
  const canFundCanonicalBooty = remainingWei >= canonicalBootyWei();

  let verdict: ProfitVerdict;
  if (sweepableWei === 0n && sweepableLamports === 0n && sweepableSats === 0n) {
    verdict = "UNPROFITABLE";
    blockers.push("No sweepable dust on documented vault/SKYNT/deploy addresses");
  } else if (netWei < 0n) {
    verdict = "UNPROFITABLE";
  } else {
    verdict = verdictFromNet(netWei, l1TransferWei);
    if (verdict === "PROFITABLE" && !canFundMinimalGas && !canFundEngineGas) {
      verdict = "BREAK-EVEN";
    }
  }

  if (!canFundCanonicalBooty) {
    blockers.push(
      `Vacuum cannot fund ${CANONICAL_BOOTY_ETH} ETH engine — on-chain sweepable dust is ${weiToEthNumber(sweepableWei)} ETH (proof-ledger only until claimed)`,
    );
  }
  if (!canFundEngineGas) {
    blockers.push(
      `Vacuum cannot fund engine gas targets (L1 claim ${formatAtomic(l1ClaimWei, "wei")}, L1 deploy ${formatAtomic(l1DeployWei, "wei")}, zkSync withdraw ${formatAtomic(zkWithdrawWei, "wei")}, Solana deploy ${formatAtomic(solDeployLamports, "lamport")})`,
    );
  }
  if (canFundMinimalGas && !canFundEngineGas) {
    blockers.push(
      `Dust exceeds sweep cost — leftover ${formatAtomic(remainingWei, "wei")} can fund a simple transfer, not claim/deploy`,
    );
  }
  if (unsweepableSats > 0n) {
    blockers.push(
      `Bitcoin genesis / unsweepable UTXOs (${unsweepableSats} sat) excluded from profit — never counted as engine capital`,
    );
  }
  if (sweepableSats > 0n) {
    blockers.push(
      `BTC dust ${sweepableSats} sat inventoried but cannot pay EVM/Solana gas without an exchange + BTC signer`,
    );
  }

  return {
    verdict,
    sweepableWei,
    sweepCostWei,
    netWei,
    sweepableLamports,
    sweepCostLamports,
    netLamports,
    sweepableSats,
    unsweepableSats,
    canFundCanonicalBooty,
    canFundEngineGas,
    coverage,
    estimatedGas: {
      l1TransferWei: l1TransferWei.toString(),
      l1ClaimWei: l1ClaimWei.toString(),
      l1DeployWei: l1DeployWei.toString(),
      zkWithdrawWei: zkWithdrawWei.toString(),
      solanaDeployLamports: solDeployLamports.toString(),
      solanaDeployWeiEquiv: solDeployWeiEquiv.toString(),
      btcSweepFeeSats: btcFee.toString(),
    },
    blockers,
  };
}

export const MAX_LIMIT_SCANNERS = [
  "failed_tx_refund",
  "unused_l2_bridge",
  "unclaimed_withdrawal",
  "stuck_allowance",
  "forgotten_test_send",
  "solana_rent_exempt",
  "leftover_erc20",
] as const;

export const MAX_L2_NETWORK_IDS = [
  "zksync",
  "arbitrum",
  "optimism",
  "base",
  "polygon",
  "linea",
  "scroll",
  "blast",
] as const;

export function maxLimitSettings(
  intervalMs = VACUUM_INTERVAL_MS_DEFAULT,
): DustVacuumMaxLimit {
  return {
    dustThreshold: "value_gt_sweep_fee",
    minDustWei: "0",
    arbitraryCutoffWei: null,
    watchIntervalMs: intervalMs,
    watchBackoffOn429: true,
    liveFlags: ["VACUUM_LIVE=1", "SWEEP=1"],
    dryRunDefault: true,
    consolidateToVault: true,
    scanners: [...MAX_LIMIT_SCANNERS],
    l2Networks: [...MAX_L2_NETWORK_IDS],
    ownFundsOnly: true,
    bitcoinGenesisSweepable: false,
  };
}

export function buildDustVacuumStatus(input: {
  mode?: DustVacuumStatus["mode"];
  rpc?: Partial<DustVacuumStatus["rpc"]>;
  addresses: DocumentedAddress[];
  lots: DustLot[];
  steps: SweepStep[];
  profit: ProfitTestResult;
  signer?: {
    address?: string | null;
    source?: string | null;
    matchesSkyntPortfolio?: boolean;
    matchesTreasureVault?: boolean;
  };
  extraBlockers?: string[];
  watchIntervalMs?: number;
}): DustVacuumStatus {
  const signerAddr = input.signer?.address ?? null;
  const blockers = [...input.profit.blockers, ...(input.extraBlockers ?? [])];

  return {
    kind: "dust-vacuum-status",
    version: "1.2.0",
    updatedAt: new Date().toISOString(),
    mode: input.mode ?? "status",
    maxLimit: maxLimitSettings(input.watchIntervalMs ?? VACUUM_INTERVAL_MS_DEFAULT),
    rpc: {
      ethereum: input.rpc?.ethereum ?? ETHEREUM_RPC_DEFAULT,
      zksync: input.rpc?.zksync ?? ZKSYNC_RPC_DEFAULT,
      solana: input.rpc?.solana ?? SOLANA_RPC_DEFAULT,
      bitcoin: input.rpc?.bitcoin ?? BTC_UTXO_API_DEFAULT,
    },
    addressesScanned: input.addresses.map((a) => ({
      id: a.id,
      chain: a.chain,
      address: a.address,
      role: a.role,
      sweepable: a.sweepable,
    })),
    dustFound: input.lots.map((lot) => ({
      id: lot.id,
      chain: lot.chain,
      address: lot.address,
      role: lot.role,
      amountAtomic: lot.amountAtomic.toString(),
      unit: lot.unit,
      display: formatAtomic(lot.amountAtomic, lot.unit),
      sweepable: lot.sweepable,
      skipReason: lot.skipReason,
    })),
    sweepPlan: input.steps.map((s) => ({
      id: s.id,
      chain: s.chain,
      from: s.from,
      to: s.to,
      amountAtomic: s.amountAtomic.toString(),
      feeAtomic: s.feeAtomic.toString(),
      netAtomic: s.netAtomic.toString(),
      action: s.action,
      executable: s.executable,
      blocker: s.blocker,
    })),
    estimatedGas: input.profit.estimatedGas,
    netProfit: {
      wei: input.profit.netWei.toString(),
      eth: weiToEthNumber(input.profit.netWei),
      lamports: input.profit.netLamports.toString(),
      sats: input.profit.sweepableSats.toString(),
      canBeNegative: true,
    },
    verdict: input.profit.verdict,
    engine: {
      canonicalBootyEth: CANONICAL_BOOTY_ETH,
      canFundCanonicalBooty: input.profit.canFundCanonicalBooty,
      canFundEngineGas: input.profit.canFundEngineGas,
      coverage: input.profit.coverage,
      note: input.profit.canFundCanonicalBooty
        ? "On-chain dust covers canonical 137 ETH engine."
        : "Proof-ledger 137 ETH is not on-chain dust. Vacuum cannot mint it.",
    },
    signer: {
      present: Boolean(signerAddr),
      address: signerAddr,
      source: input.signer?.source ?? null,
      matchesSkyntPortfolio: Boolean(input.signer?.matchesSkyntPortfolio),
      matchesTreasureVault: Boolean(input.signer?.matchesTreasureVault),
    },
    blockers: [...new Set(blockers)],
  };
}

/** Guard: RPC/parser must pass 0n on failure — never canonical booty. */
export function parseBalanceHex(hex: string | null | undefined): bigint {
  if (!hex || hex === "0x" || hex === "0x0") return 0n;
  try {
    const n = BigInt(hex);
    if (n === canonicalBootyWei()) {
      /* allowed only if the chain actually returned that exact hex — still a real balance */
      return n;
    }
    if (n < 0n) return 0n;
    return n;
  } catch {
    return 0n;
  }
}
