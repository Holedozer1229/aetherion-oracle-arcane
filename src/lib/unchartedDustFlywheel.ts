/**
 * Uncharted dust flywheel — own-key leftovers the vacuum watch never listed.
 *
 * Dust is a STOCK. The pirate trick is legal and honest:
 *   1. Inventory uncharted own-wallet surfaces (L2s, ERC-4337, paymaster,
 *      messenger, originated bridge payloads, Solana rent, Permit2, failed-tx,
 *      WETH unwrap).
 *   2. Keep a GAS TANK so the engine can run the next cycle.
 *   3. Wrap surplus to WETH and dock it at the CREATE2 liquidity berth
 *      so *ability to extract* compounds even when the well is one-shot.
 *
 * After one real sweep the well is empty unless new leftover arrives.
 * 137 ETH is ledger-only — never spendable L1. Never sweep strangers.
 * Dry-run default. Live sweep only with VACUUM_LIVE/VACUUM_SWEEP + own keys.
 */

import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import {
  ENGINE_GAS,
  LAST_VACUUM_NET_WEI,
  engineSelfFundPerDay,
  ethToUsd,
  parseWei,
  roundUsd,
  weiToEth,
  type EngineSelfFund,
} from "./engineSelfFund";
import {
  SOLANA_DEPLOY_WALLET,
  SOLANA_DERIVED_EVM,
  SKYNT_PORTFOLIO,
  STABLE_WEI_PER_WHOLE,
  WATCH_GAS,
  applyExecutionGates,
  evaluateWatchProfit,
  evmCostWei,
  isEvmAddress,
  isLiveBroadcastEnabled,
  isOwnedEvmAddress,
  isOwnedSolanaAddress,
  isRevokeEnabled,
  normalizeEvm,
  parseAtomic,
  spendableAfterFee,
  weiToEthNumber,
  type WatchFinding,
  type WatchRole,
} from "./vacuumWatch";

export {
  ENGINE_GAS,
  LAST_VACUUM_NET_WEI,
  engineSelfFundPerDay,
  type EngineSelfFund,
} from "./engineSelfFund";

/** 15% of extracted net stays as L1 ETH so the next cycle can pay gas. */
export const GAS_TANK_BPS = 1_500;
export const BPS_DENOMINATOR = 10_000;

/** CREATE2 liquidity berth — surplus WETH docks here. */
export const FLYWHEEL_BERTH = "0xc1FDAd265861030256A913e4Ba4D1E98fD87dD04";
export const L1_WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";

export const ENTRYPOINT_V06 = "0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789";
export const ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

export const UNCHARTED_FLYWHEEL_PATH = "/treasure/uncharted-dust-flywheel.json";
export const ENGINE_SELF_FUND_PATH = "/treasure/engine-self-fund-day.json";

export const FLYWHEEL_GAS = {
  unwrapWeth: 45_000n,
  entryPointWithdraw: 80_000n,
  erc20Transfer: WATCH_GAS.l1Erc20Transfer,
  l1Transfer: WATCH_GAS.l1Transfer,
  l2Transfer: 21_000n,
} as const;

export type UnchartedSurface =
  | "l2_native"
  | "l2_stable"
  | "entrypoint_deposit"
  | "paymaster_deposit"
  | "messenger_eth"
  | "wormhole_unclaimed"
  | "cctp_unclaimed"
  | "layerzero_unclaimed"
  | "solana_rent"
  | "permit2_allowance"
  | "failed_tx_refund"
  | "weth_unwrap";

export type FlywheelAction =
  | "inventory_only"
  | "sweep_own"
  | "unwrap"
  | "close_ata"
  | "revoke"
  | "skip";

export type UnchartedChainId =
  | "ethereum"
  | "zksync"
  | "base"
  | "optimism"
  | "arbitrum"
  | "scroll"
  | "linea"
  | "polygon"
  | "blast"
  | "mode"
  | "solana";

export type UnchartedChain = {
  id: UnchartedChainId;
  name: string;
  chainId: number;
  rpc: string;
  /** Native is ETH (not MATIC). Polygon stays inventory-only — no invented MATIC/ETH rate. */
  ethNative: boolean;
  /** Vacuum watch already lists this chain's native leftover. */
  vacuumListsNative: boolean;
  tokens: Array<{
    symbol: string;
    address: `0x${string}`;
    decimals: number;
    weiPerWhole?: bigint;
  }>;
};

/**
 * L2s + cheap public RPCs the vacuum module never inventoried.
 * zkSync/ethereum native are charted; their EntryPoint / WETH / stables are not.
 */
export const UNCHARTED_CHAINS: UnchartedChain[] = [
  {
    id: "ethereum",
    name: "Ethereum",
    chainId: 1,
    rpc: "https://ethereum.publicnode.com",
    ethNative: true,
    vacuumListsNative: true,
    tokens: [
      { symbol: "WETH", address: L1_WETH, decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "USDT", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "DAI", address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "zksync",
    name: "zkSync Era",
    chainId: 324,
    rpc: "https://mainnet.era.zksync.io",
    ethNative: true,
    vacuumListsNative: true,
    tokens: [
      { symbol: "WETH", address: "0x5AEa5775959fBC2557Cc8789bC1bf90A239D9a91", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0x1d17CBcF0D6D143135aE902365D2E5e09E2C6c1B", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "base",
    name: "Base",
    chainId: 8453,
    rpc: "https://mainnet.base.org",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x4200000000000000000000000000000000000006", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "USDT", address: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "optimism",
    name: "Optimism",
    chainId: 10,
    rpc: "https://mainnet.optimism.io",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x4200000000000000000000000000000000000006", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "USDT", address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "DAI", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "arbitrum",
    name: "Arbitrum One",
    chainId: 42161,
    rpc: "https://arb1.arbitrum.io/rpc",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "USDT", address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "DAI", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "scroll",
    name: "Scroll",
    chainId: 534352,
    rpc: "https://rpc.scroll.io",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x5300000000000000000000000000000000000004", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0x06eFdBFf2a14a7c8E15944D1F4A48F9F95F663A4", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "linea",
    name: "Linea",
    chainId: 59144,
    rpc: "https://rpc.linea.build",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0xe5D7C2a44FfDDf6b295A15c148167daaAf5Cf34f", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0x176211869cA2b568f2A7D4EE941E073a821EE1ff", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "polygon",
    name: "Polygon",
    chainId: 137,
    rpc: "https://polygon-bor-rpc.publicnode.com",
    ethNative: false,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "USDT", address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
      { symbol: "DAI", address: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063", decimals: 18, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
  {
    id: "blast",
    name: "Blast",
    chainId: 81457,
    rpc: "https://rpc.blast.io",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x4300000000000000000000000000000000000004", decimals: 18, weiPerWhole: 10n ** 18n },
    ],
  },
  {
    id: "mode",
    name: "Mode",
    chainId: 34443,
    rpc: "https://mainnet.mode.network",
    ethNative: true,
    vacuumListsNative: false,
    tokens: [
      { symbol: "WETH", address: "0x4200000000000000000000000000000000000006", decimals: 18, weiPerWhole: 10n ** 18n },
      { symbol: "USDC", address: "0xd988097fb8612cc24eeC14542bC03424c656005f", decimals: 6, weiPerWhole: STABLE_WEI_PER_WHOLE },
    ],
  },
];

export const FLYWHEEL_OWNED_EOAS = [
  { address: TREASURE_VAULT, role: "treasure_vault" as WatchRole, sweepNative: false },
  { address: SKYNT_PORTFOLIO, role: "skynt_portfolio" as WatchRole, sweepNative: true },
  { address: SOLANA_DERIVED_EVM, role: "solana_derived_evm" as WatchRole, sweepNative: true },
] as const;

export type UnchartedFinding = {
  id: string;
  surface: UnchartedSurface;
  chain: UnchartedChainId | "bitcoin";
  from: string;
  role: WatchRole;
  amountAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
  weiEquiv: bigint;
  unit: "wei" | "lamport" | "token" | "payload" | "matic" | "allowance";
  action: FlywheelAction;
  charted: boolean;
  extractable: boolean;
  executable: boolean;
  proofAvailable: boolean;
  detail: string;
  blocker?: string;
};

export type OriginatedPayload = {
  protocol: "wormhole" | "cctp" | "layerzero";
  originatedBy: string;
  amountWei?: string | bigint;
  proofAvailable: boolean;
  /** False for 137 ETH ghost-galleon / SKYNT ledger proofs. */
  spendable: boolean;
  claimed?: boolean;
  source?: string;
  note?: string;
};

export type ChainSnapshot = {
  chain: UnchartedChainId;
  weiPerGas: bigint;
  rpcOk: boolean;
  rpcError?: string;
  natives: Array<{ address: string; wei: bigint }>;
  tokens: Array<{ address: string; token: string; symbol: string; amount: bigint; decimals: number }>;
  entryPointDeposits: Array<{
    address: string;
    entryPoint: string;
    version: "v0.6" | "v0.7";
    depositWei: bigint;
    stakeWei?: bigint;
  }>;
  messengerCredits: Array<{ address: string; contract: string; wei: bigint; proofReady: boolean }>;
};

export type FlywheelSplit = {
  netWei: bigint;
  gasTankBps: number;
  tankWei: bigint;
  berthWei: bigint;
  tankEth: number;
  berthEth: number;
  tankUsd: number;
  berthUsd: number;
  destination: string;
  wrapTo: "WETH";
};

export type FlywheelSplitJson = Omit<FlywheelSplit, "netWei" | "tankWei" | "berthWei"> & {
  netWei: string;
  tankWei: string;
  berthWei: string;
};

export function serializeSplit(split: FlywheelSplit): FlywheelSplitJson {
  return {
    ...split,
    netWei: split.netWei.toString(),
    tankWei: split.tankWei.toString(),
    berthWei: split.berthWei.toString(),
  };
}

export type FlywheelReport = {
  kind: "uncharted-dust-flywheel";
  version: "1.0.0";
  stock: true;
  updatedAt: string;
  mode: "dry-run" | "live";
  ethUsdOracle: number;
  ghostGalleonExcludedEth: number;
  chainsScanned: number;
  chainsReached: number;
  unchartedSourcesFound: number;
  chartedFoldIns: number;
  extractableWei: string;
  extractableEth: number;
  usdPerDryRun: number;
  unchartedExtractableWei: string;
  unchartedExtractableEth: number;
  chartedVacuumNetWei: string;
  split: FlywheelSplitJson;
  selfFund: EngineSelfFund;
  honest: {
    nature: "one-shot-stock";
    usdOnce: number;
    usdPerDayAfterSweep: 0;
    note: string;
  };
  hypotheticalIfRecurring: {
    labeled: "hypothetical";
    usdPerDayIf60sWatch: number;
    note: string;
  };
  findings: Array<Omit<UnchartedFinding, "amountAtomic" | "feeAtomic" | "netAtomic" | "weiEquiv"> & {
    amountAtomic: string;
    feeAtomic: string;
    netAtomic: string;
    weiEquiv: string;
  }>;
  rpc: Record<string, { url: string; ok: boolean; error?: string }>;
  spendability: {
    operatorL1Eth: 0;
    vaultIsEoa: true;
    liveRequiresOwnKey: true;
    note: string;
  };
  copy: {
    title: string;
    tagline: string;
    body: string;
  };
};

export function isSweepBroadcastEnabled(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  const sweep = env.VACUUM_SWEEP;
  return isLiveBroadcastEnabled(env) || sweep === "1" || sweep === "true";
}

export function tokenWeiEquiv(amount: bigint, decimals: number, weiPerWhole?: bigint): bigint {
  if (amount <= 0n) return 0n;
  if (weiPerWhole == null || weiPerWhole <= 0n) return 0n;
  return (amount * weiPerWhole) / 10n ** BigInt(decimals);
}

export function splitGasTankAndBerth(
  netWei: bigint,
  gasTankBps = GAS_TANK_BPS,
  ethUsd = ETH_USD_ORACLE,
): FlywheelSplit {
  const bps = Number.isFinite(gasTankBps) ? Math.min(10_000, Math.max(0, Math.floor(gasTankBps))) : GAS_TANK_BPS;
  const pile = netWei > 0n ? netWei : 0n;
  const tankWei = (pile * BigInt(bps)) / BigInt(BPS_DENOMINATOR);
  const berthWei = pile - tankWei;
  const tankEth = weiToEth(tankWei);
  const berthEth = weiToEth(berthWei);
  return {
    netWei: pile,
    gasTankBps: bps,
    tankWei,
    berthWei,
    tankEth,
    berthEth,
    tankUsd: ethToUsd(tankEth, ethUsd),
    berthUsd: ethToUsd(berthEth, ethUsd),
    destination: FLYWHEEL_BERTH,
    wrapTo: "WETH",
  };
}

function finding(partial: Omit<UnchartedFinding, "netAtomic" | "extractable" | "executable"> & {
  netAtomic?: bigint;
  extractable?: boolean;
  executable?: boolean;
}): UnchartedFinding {
  const net = partial.netAtomic ?? (partial.weiEquiv > partial.feeAtomic ? partial.weiEquiv - partial.feeAtomic : 0n);
  const inventory = partial.action === "inventory_only" || partial.action === "skip" || partial.action === "revoke";
  const extractable =
    partial.extractable ??
    (!inventory &&
      !partial.blocker &&
      net > 0n &&
      (partial.unit === "wei" || partial.unit === "token") &&
      partial.weiEquiv > 0n);
  return {
    ...partial,
    netAtomic: net,
    extractable,
    executable: false,
  };
}

export function scanUnchartedNatives(
  snapshots: ChainSnapshot[],
  operatorSigner?: string | null,
): UnchartedFinding[] {
  const out: UnchartedFinding[] = [];
  for (const snap of snapshots) {
    const chain = UNCHARTED_CHAINS.find((c) => c.id === snap.chain);
    if (!chain) continue;
    for (const row of snap.natives) {
      if (!isOwnedEvmAddress(row.address, operatorSigner)) {
        out.push(
          finding({
            id: `native-stranger-${snap.chain}-${normalizeEvm(row.address).slice(0, 10)}`,
            surface: "l2_native",
            chain: snap.chain,
            from: row.address,
            role: "operator_signer",
            amountAtomic: 0n,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "wei",
            action: "skip",
            charted: false,
            proofAvailable: false,
            blocker: "stranger_wallet_refused",
            detail: "Never sweep third-party L2 natives",
          }),
        );
        continue;
      }
      const owned = FLYWHEEL_OWNED_EOAS.find((w) => normalizeEvm(w.address) === normalizeEvm(row.address));
      const role = owned?.role ?? "operator_signer";
      const vault = role === "treasure_vault";
      if (!chain.ethNative) {
        out.push(
          finding({
            id: `native-${snap.chain}-${role}`,
            surface: "l2_native",
            chain: snap.chain,
            from: row.address,
            role,
            amountAtomic: row.wei,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "matic",
            action: "inventory_only",
            charted: false,
            proofAvailable: false,
            blocker: "no_honest_eth_price_for_matic",
            detail: `Polygon native ${row.wei.toString()} wei MATIC — no in-repo MATIC/ETH oracle, fail-closed inventory`,
          }),
        );
        continue;
      }
      if (chain.vacuumListsNative) {
        out.push(
          finding({
            id: `native-charted-${snap.chain}-${role}`,
            surface: "l2_native",
            chain: snap.chain,
            from: row.address,
            role,
            amountAtomic: row.wei,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "wei",
            action: "inventory_only",
            charted: true,
            proofAvailable: false,
            detail: `${chain.name} native already in vacuum watch — counted once via chartedVacuumNetWei, not doubled here`,
          }),
        );
        continue;
      }
      if (vault) {
        out.push(
          finding({
            id: `native-vault-${snap.chain}`,
            surface: "l2_native",
            chain: snap.chain,
            from: row.address,
            role,
            amountAtomic: row.wei,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "wei",
            action: "inventory_only",
            charted: false,
            proofAvailable: false,
            detail: `Vault ${weiToEthNumber(row.wei)} ETH on ${chain.name} — destination, not a stranger sweep`,
          }),
        );
        continue;
      }
      const fee = evmCostWei(snap.weiPerGas, FLYWHEEL_GAS.l2Transfer);
      const gross = spendableAfterFee(row.wei, fee);
      out.push(
        finding({
          id: `native-${snap.chain}-${role}`,
          surface: "l2_native",
          chain: snap.chain,
          from: row.address,
          role,
          amountAtomic: row.wei,
          feeAtomic: gross > 0n ? fee : 0n,
          weiEquiv: gross,
          unit: "wei",
          action: gross > fee ? "sweep_own" : row.wei > 0n ? "skip" : "skip",
          charted: false,
          proofAvailable: false,
          blocker: row.wei > 0n && gross <= fee ? "dust_below_gas" : undefined,
          detail: `Uncharted ${chain.name} native ${weiToEthNumber(row.wei)} ETH vs live fee ${weiToEthNumber(fee)} ETH`,
        }),
      );
    }
  }
  return out;
}

export function scanUnchartedTokens(
  snapshots: ChainSnapshot[],
  operatorSigner?: string | null,
): UnchartedFinding[] {
  const out: UnchartedFinding[] = [];
  for (const snap of snapshots) {
    const chain = UNCHARTED_CHAINS.find((c) => c.id === snap.chain);
    if (!chain) continue;
    for (const row of snap.tokens) {
      if (!isOwnedEvmAddress(row.address, operatorSigner)) {
        out.push(
          finding({
            id: `token-stranger-${snap.chain}-${row.symbol}`,
            surface: row.symbol === "WETH" ? "weth_unwrap" : "l2_stable",
            chain: snap.chain,
            from: row.address,
            role: "operator_signer",
            amountAtomic: 0n,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "token",
            action: "skip",
            charted: false,
            proofAvailable: false,
            blocker: "stranger_wallet_refused",
            detail: "Never sweep third-party tokens",
          }),
        );
        continue;
      }
      const owned = FLYWHEEL_OWNED_EOAS.find((w) => normalizeEvm(w.address) === normalizeEvm(row.address));
      const role = owned?.role ?? "operator_signer";
      const meta = chain.tokens.find((t) => t.symbol === row.symbol && normalizeEvm(t.address) === normalizeEvm(row.token));
      const weiEquiv = tokenWeiEquiv(row.amount, row.decimals, meta?.weiPerWhole);
      const isWeth = row.symbol === "WETH";
      const surface: UnchartedSurface = isWeth ? "weth_unwrap" : "l2_stable";

      if (chain.id === "ethereum") {
        out.push(
          finding({
            id: `token-charted-${role}-${row.symbol}`,
            surface,
            chain: snap.chain,
            from: row.address,
            role,
            amountAtomic: row.amount,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "token",
            action: row.amount > 0n ? "inventory_only" : "skip",
            charted: true,
            proofAvailable: false,
            detail: `L1 ${row.symbol} already in vacuum forgotten_send — counted once via chartedVacuumNetWei, not doubled here`,
          }),
        );
        continue;
      }

      if (!chain.ethNative) {
        out.push(
          finding({
            id: `token-${snap.chain}-${role}-${row.symbol}`,
            surface,
            chain: snap.chain,
            from: row.address,
            role,
            amountAtomic: row.amount,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "token",
            action: row.amount > 0n ? "inventory_only" : "skip",
            charted: false,
            proofAvailable: false,
            blocker: row.amount > 0n ? "polygon_fee_in_matic_no_honest_eth_gas" : undefined,
            detail: `${row.symbol} ${row.amount.toString()} on Polygon — gas is MATIC, fail-closed inventory`,
          }),
        );
        continue;
      }

      const gasUnits = isWeth ? FLYWHEEL_GAS.unwrapWeth : FLYWHEEL_GAS.erc20Transfer;
      const fee = evmCostWei(snap.weiPerGas, gasUnits);
      const net = weiEquiv > fee ? weiEquiv - fee : 0n;
      const action: FlywheelAction =
        role === "treasure_vault"
          ? "inventory_only"
          : net > 0n
            ? isWeth
              ? "unwrap"
              : "sweep_own"
            : row.amount > 0n
              ? "skip"
              : "skip";
      out.push(
        finding({
          id: `token-${snap.chain}-${role}-${row.symbol}`,
          surface,
          chain: snap.chain,
          from: row.address,
          role,
          amountAtomic: row.amount,
          feeAtomic: weiEquiv > 0n ? fee : 0n,
          weiEquiv,
          netAtomic: role === "treasure_vault" ? 0n : net,
          unit: "token",
          action,
          charted: false,
          proofAvailable: false,
          blocker:
            role === "treasure_vault"
              ? undefined
              : row.amount > 0n && weiEquiv <= fee
                ? "dust_below_gas"
                : undefined,
          detail: isWeth
            ? `Own-address WETH unwrap dust on ${chain.name}: ${weiToEthNumber(weiEquiv)} ETH vs unwrap fee ${weiToEthNumber(fee)}`
            : `Own-address ${row.symbol} on ${chain.name} ≈ ${weiToEthNumber(weiEquiv)} ETH @ $${ETH_USD_ORACLE}/ETH`,
        }),
      );
    }
  }
  return out;
}

export function scanEntryPointAndPaymaster(
  snapshots: ChainSnapshot[],
  operatorSigner?: string | null,
): UnchartedFinding[] {
  const out: UnchartedFinding[] = [];
  for (const snap of snapshots) {
    for (const row of snap.entryPointDeposits) {
      if (!isOwnedEvmAddress(row.address, operatorSigner)) {
        out.push(
          finding({
            id: `ep-stranger-${row.version}`,
            surface: "entrypoint_deposit",
            chain: snap.chain,
            from: row.address,
            role: "operator_signer",
            amountAtomic: 0n,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "wei",
            action: "skip",
            charted: false,
            proofAvailable: false,
            blocker: "stranger_wallet_refused",
            detail: "Never withdraw a stranger's EntryPoint deposit",
          }),
        );
        continue;
      }
      const owned = FLYWHEEL_OWNED_EOAS.find((w) => normalizeEvm(w.address) === normalizeEvm(row.address));
      const role = owned?.role ?? "operator_signer";
      const fee = evmCostWei(snap.weiPerGas, FLYWHEEL_GAS.entryPointWithdraw);
      const depositNet = spendableAfterFee(row.depositWei, fee);
      out.push(
        finding({
          id: `ep-${snap.chain}-${role}-${row.version}`,
          surface: "entrypoint_deposit",
          chain: snap.chain,
          from: row.entryPoint,
          role,
          amountAtomic: row.depositWei,
          feeAtomic: depositNet > 0n ? fee : 0n,
          weiEquiv: depositNet,
          unit: "wei",
          action: depositNet > fee ? "sweep_own" : row.depositWei > 0n ? "skip" : "skip",
          charted: false,
          proofAvailable: false,
          blocker: row.depositWei > 0n && depositNet <= fee ? "dust_below_gas" : undefined,
          detail: `ERC-4337 EntryPoint ${row.version} deposit ${weiToEthNumber(row.depositWei)} ETH for ${row.address} on ${snap.chain}`,
        }),
      );
      const stake = parseAtomic(row.stakeWei);
      if (stake > 0n) {
        out.push(
          finding({
            id: `paymaster-${snap.chain}-${role}-${row.version}`,
            surface: "paymaster_deposit",
            chain: snap.chain,
            from: row.entryPoint,
            role,
            amountAtomic: stake,
            feeAtomic: 0n,
            weiEquiv: 0n,
            unit: "wei",
            action: "inventory_only",
            charted: false,
            proofAvailable: false,
            blocker: "paymaster_stake_needs_unstake_delay",
            detail: `Paymaster/account stake ${weiToEthNumber(stake)} ETH on EntryPoint ${row.version} — inventory until unstake delay elapses`,
          }),
        );
      }
    }
    for (const msg of snap.messengerCredits) {
      if (!isOwnedEvmAddress(msg.address, operatorSigner)) continue;
      const owned = FLYWHEEL_OWNED_EOAS.find((w) => normalizeEvm(w.address) === normalizeEvm(msg.address));
      const role = owned?.role ?? "operator_signer";
      out.push(
        finding({
          id: `messenger-${snap.chain}-${role}-${normalizeEvm(msg.contract).slice(0, 10)}`,
          surface: "messenger_eth",
          chain: snap.chain,
          from: msg.contract,
          role,
          amountAtomic: msg.wei,
          feeAtomic: 0n,
          weiEquiv: 0n,
          unit: "wei",
          action: "inventory_only",
          charted: false,
          proofAvailable: msg.proofReady,
          blocker: msg.proofReady ? undefined : "messenger_eth_needs_proof",
          detail: `Messenger/portal credit ${weiToEthNumber(msg.wei)} ETH at ${msg.contract} — ${
            msg.proofReady ? "proof flagged, still inventory until a documented finalize path exists" : "no proof, do not invent a claim"
          }`,
        }),
      );
    }
  }
  return out;
}

export function scanOriginatedPayloads(
  records: OriginatedPayload[],
  operatorSigner?: string | null,
): UnchartedFinding[] {
  return records.map((row, i) => {
    const surface: UnchartedSurface =
      row.protocol === "cctp" ? "cctp_unclaimed" : row.protocol === "layerzero" ? "layerzero_unclaimed" : "wormhole_unclaimed";
    const owned = isOwnedEvmAddress(row.originatedBy, operatorSigner) || isOwnedSolanaAddress(row.originatedBy);
    const amount = parseWei(row.amountWei);
    const ghost = !row.spendable || amount >= parseWei("100000000000000000000");
    const blocker = !owned
      ? "stranger_wallet_refused"
      : ghost
        ? "ghost_galleon_ledger_only"
        : row.claimed
          ? "payload_already_claimed"
          : !row.proofAvailable
            ? "unclaimed_payload_needs_proof"
            : "proof_present_no_invented_claim_path";
    return finding({
      id: `${row.protocol}-${i}-${(row.source ?? "record").replace(/[^a-z0-9-]/gi, "").slice(0, 24)}`,
      surface,
      chain: "ethereum",
      from: row.originatedBy,
      role: "skynt_portfolio",
      amountAtomic: amount,
      feeAtomic: 0n,
      weiEquiv: 0n,
      unit: "payload",
      action: "inventory_only",
      charted: false,
      proofAvailable: !!row.proofAvailable,
      blocker,
      detail:
        row.note ??
        `${row.protocol} payload we originated — inventory only. ${
          ghost ? "137 ETH / ledger proofs are not spendable L1." : "No invented claim without a documented proof path."
        }`,
    });
  });
}

export function foldChartedVacuumFindings(watchFindings: WatchFinding[]): UnchartedFinding[] {
  return watchFindings.map((f) => {
    const surface: UnchartedSurface =
      f.scanner === "solana_rent"
        ? "solana_rent"
        : f.scanner === "erc20_allowance"
          ? "permit2_allowance"
          : f.scanner === "failed_tx_refund"
            ? "failed_tx_refund"
            : f.unit === "wei" && /weth/i.test(f.detail)
              ? "weth_unwrap"
              : "failed_tx_refund";
    const action: FlywheelAction =
      f.action === "close_ata"
        ? "close_ata"
        : f.action === "revoke_allowance"
          ? "revoke"
          : f.action === "inventory_only"
            ? "inventory_only"
            : f.action === "skip"
              ? "skip"
              : "sweep_own";
    const weiEquiv = f.unit === "wei" ? f.netAtomic : 0n;
    return finding({
      id: `fold-${f.id}`,
      surface,
      chain: f.chain === "bitcoin" ? "bitcoin" : f.chain === "solana" ? "solana" : f.chain === "zksync" ? "zksync" : "ethereum",
      from: f.from,
      role: f.role,
      amountAtomic: f.amountAtomic,
      feeAtomic: f.feeAtomic,
      weiEquiv,
      netAtomic: f.unit === "wei" ? f.netAtomic : 0n,
      unit: f.unit === "lamport" ? "lamport" : f.unit === "allowance" ? "allowance" : "wei",
      action,
      charted: true,
      proofAvailable: f.action === "claim_l1_withdrawal",
      blocker: f.blocker,
      extractable: false,
      detail: `Fold-in ${f.scanner}: ${f.detail}`,
    });
  });
}

export function evaluateFlywheelExtractable(findings: UnchartedFinding[]): {
  extractableWei: bigint;
  unchartedWei: bigint;
  sourcesFound: number;
  chartedFoldIns: number;
} {
  let unchartedWei = 0n;
  let sourcesFound = 0;
  let chartedFoldIns = 0;
  for (const f of findings) {
    if (f.charted) chartedFoldIns += 1;
    if (f.action === "skip" && !f.blocker) continue;
    if (!f.charted && (f.amountAtomic > 0n || f.weiEquiv > 0n || !!f.blocker)) sourcesFound += 1;
    if (!f.extractable) continue;
    if (f.action === "inventory_only" || f.action === "revoke") continue;
    if (f.unit === "payload" || f.unit === "matic" || f.unit === "allowance" || f.unit === "lamport") continue;
    if (f.blocker === "stranger_wallet_refused" || f.blocker === "ghost_galleon_ledger_only") continue;
    unchartedWei += f.netAtomic > 0n ? f.netAtomic : 0n;
  }
  return { extractableWei: unchartedWei, unchartedWei, sourcesFound, chartedFoldIns };
}

export function composeExtractableNet(input: {
  chartedVacuumNetWei?: string | bigint;
  findings: UnchartedFinding[];
}): { extractableWei: bigint; unchartedWei: bigint; chartedWei: bigint; sourcesFound: number; chartedFoldIns: number } {
  const scored = evaluateFlywheelExtractable(input.findings);
  const chartedWei = parseWei(input.chartedVacuumNetWei ?? 0n);
  return {
    extractableWei: chartedWei + scored.unchartedWei,
    unchartedWei: scored.unchartedWei,
    chartedWei,
    sourcesFound: scored.sourcesFound,
    chartedFoldIns: scored.chartedFoldIns,
  };
}

export function applyFlywheelGates(
  findings: UnchartedFinding[],
  opts: {
    live: boolean;
    revoke: boolean;
    signerAddress?: string | null;
    solanaSignerPresent?: boolean;
  },
): UnchartedFinding[] {
  return findings.map((f) => {
    if (f.action === "skip" || f.action === "inventory_only") {
      return { ...f, executable: false };
    }
    if (!opts.live) {
      return { ...f, executable: false, blocker: f.blocker ?? "dry_run_default" };
    }
    if (f.action === "revoke" && !opts.revoke) {
      return { ...f, executable: false, blocker: "VACUUM_REVOKE=1 required for allowance broadcasts" };
    }
    if (f.chain === "solana") {
      if (!opts.solanaSignerPresent) {
        return { ...f, executable: false, blocker: f.blocker ?? "solana_keypair_missing" };
      }
      return { ...f, executable: f.extractable && !f.blocker };
    }
    if (f.chain === "bitcoin") {
      return { ...f, executable: false, blocker: f.blocker ?? "bitcoin_not_sweepable" };
    }
    const signer = opts.signerAddress;
    const owns =
      !!signer &&
      isEvmAddress(signer) &&
      (normalizeEvm(f.from) === normalizeEvm(signer) ||
        (isOwnedEvmAddress(signer) && isOwnedEvmAddress(f.from) && f.surface === "entrypoint_deposit"));
    if (!owns) {
      return { ...f, executable: false, blocker: f.blocker ?? "signer_does_not_own_source" };
    }
    return { ...f, executable: f.extractable && !f.blocker };
  });
}

export function flywheelCopy() {
  return {
    title: "Uncharted dust flywheel",
    tagline: "Chart the leftover seas the vacuum never sailed — tank the engine, dock the surplus.",
    body:
      "Arrr: dust is a stock, not a wage. We inventory every own-key scrap on uncharted L2s, ERC-4337 deposits, idle paymaster stake, messenger credits we originated, Solana rent, Permit2 leftovers, failed-tx refunds, and WETH unwrap dust. First cut stays in the L1 gas tank so the engine never dies. The rest wraps to WETH and compounds into the CREATE2 berth — ability to extract, not a fake APY. After one real sweep the well is empty unless new leftover washes in. 137 ETH stays ledger-only. No stranger wallets. No invented claims.",
  };
}

export function isInterestingFinding(f: UnchartedFinding): boolean {
  return f.action !== "skip" || !!f.blocker || f.amountAtomic > 0n || f.weiEquiv > 0n;
}

export function serializeFinding(f: UnchartedFinding): FlywheelReport["findings"][number] {
  return {
    ...f,
    amountAtomic: f.amountAtomic.toString(),
    feeAtomic: f.feeAtomic.toString(),
    netAtomic: f.netAtomic.toString(),
    weiEquiv: f.weiEquiv.toString(),
  };
}

export function buildUnchartedFlywheel(input: {
  findings: UnchartedFinding[];
  chartedVacuumNetWei?: string | bigint;
  dryRunCycles?: number;
  intervalMs?: number;
  ethUsd?: number;
  l1WeiPerGas?: string | bigint;
  zkWeiPerGas?: string | bigint;
  l1BaseFeeWei?: string | bigint | null;
  gasSource?: "live" | "fallback";
  gasTankBps?: number;
  mode?: "dry-run" | "live";
  rpc?: FlywheelReport["rpc"];
  chainsReached?: number;
  updatedAt?: string;
}): FlywheelReport {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const composed = composeExtractableNet({
    chartedVacuumNetWei: input.chartedVacuumNetWei ?? LAST_VACUUM_NET_WEI,
    findings: input.findings,
  });
  const split = splitGasTankAndBerth(composed.extractableWei, input.gasTankBps ?? GAS_TANK_BPS, ethUsd);
  const selfFund = engineSelfFundPerDay({
    netWei: composed.extractableWei,
    dryRunCycles: input.dryRunCycles,
    intervalMs: input.intervalMs,
    ethUsd,
    l1WeiPerGas: input.l1WeiPerGas,
    zkWeiPerGas: input.zkWeiPerGas,
    l1BaseFeeWei: input.l1BaseFeeWei,
    gasSource: input.gasSource,
    updatedAt: input.updatedAt,
  });
  const usdOnce = roundUsd(ethToUsd(weiToEth(composed.extractableWei), ethUsd));
  const copy = flywheelCopy();
  const rpc = input.rpc ?? {};
  const chainsReached =
    input.chainsReached ?? Object.values(rpc).filter((r) => r.ok).length;

  return {
    kind: "uncharted-dust-flywheel",
    version: "1.0.0",
    stock: true,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.mode ?? "dry-run",
    ethUsdOracle: ethUsd,
    ghostGalleonExcludedEth: CANONICAL_BOOTY_ETH,
    chainsScanned: UNCHARTED_CHAINS.length,
    chainsReached,
    unchartedSourcesFound: composed.sourcesFound,
    chartedFoldIns: composed.chartedFoldIns,
    extractableWei: composed.extractableWei.toString(),
    extractableEth: weiToEth(composed.extractableWei),
    usdPerDryRun: usdOnce,
    unchartedExtractableWei: composed.unchartedWei.toString(),
    unchartedExtractableEth: weiToEth(composed.unchartedWei),
    chartedVacuumNetWei: composed.chartedWei.toString(),
    split: serializeSplit(split),
    selfFund,
    honest: {
      nature: "one-shot-stock",
      usdOnce,
      usdPerDayAfterSweep: 0,
      note:
        "One-shot leftover. Gas-tank bps keep the engine alive from this pile; they do not mint a daily wage. After a real sweep the well is empty — $0/day until new dust arrives. Do not multiply 0.00712 × N cycles.",
    },
    hypotheticalIfRecurring: {
      labeled: "hypothetical",
      usdPerDayIf60sWatch: selfFund.hypotheticalIfRecurring.usdPerDayIf60sWatch,
      note: "HYPOTHETICAL only — if the same leftover arrived every 60s helm tick. Not a promised APY or wage.",
    },
    findings: input.findings.filter(isInterestingFinding).map(serializeFinding),
    rpc,
    spendability: {
      operatorL1Eth: 0,
      vaultIsEoa: true,
      liveRequiresOwnKey: true,
      note:
        "Operator 0xf8F3… has 0 L1 ETH. Vault 0xc5a4… is an EOA. Live sweep needs VACUUM_LIVE/VACUUM_SWEEP plus the key that owns the source — fail-closed otherwise.",
    },
    copy,
  };
}

export function serializeFlywheel(report: FlywheelReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function defaultGhostGalleonPayloads(): OriginatedPayload[] {
  return [
    {
      protocol: "wormhole",
      originatedBy: SKYNT_PORTFOLIO,
      amountWei: "137000000000000000000",
      proofAvailable: true,
      spendable: false,
      source: "public/treasure/wormhole_vaa_47fa.json",
      note: "Wormhole VAA treasure proof — 137 ETH ledger-only, not a claimable L1 balance",
    },
    {
      protocol: "layerzero",
      originatedBy: SKYNT_PORTFOLIO,
      amountWei: "137000000000000000000",
      proofAvailable: true,
      spendable: false,
      source: "public/treasure/layerzero_delivery_079b.json",
      note: "LayerZero delivery treasure proof — 137 ETH ledger-only",
    },
    {
      protocol: "cctp",
      originatedBy: SKYNT_PORTFOLIO,
      amountWei: 0n,
      proofAvailable: false,
      spendable: true,
      source: "none",
      note: "No originated CCTP payload on file — inventory empty, do not invent a claim",
    },
  ];
}

export {
  applyExecutionGates,
  evaluateWatchProfit,
  isLiveBroadcastEnabled,
  isRevokeEnabled,
  parseAtomic,
  parseWei,
  weiToEth,
  weiToEthNumber,
};
