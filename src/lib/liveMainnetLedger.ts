/**
 * Live mainnet ledger — records what public RPCs actually show.
 * Does not mint 137 ETH. Does not broadcast without an own key and L1 gas.
 */

import { keccak256, stringToHex } from "viem";
import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET as SKYNT_PORTFOLIO_EVM } from "./zkStarknetClaim";
import { LAST_VACUUM_NET_WEI, ethToUsd, parseWei, roundUsd, weiToEth } from "./engineSelfFund";
import { FLYWHEEL_BERTH } from "./unchartedDustFlywheel";
import { EXCAL_CREATE2_PREDICTED, opReturnLast20 } from "./eip7949Excal";

export const LIVE_LEDGER_PATH = "/treasure/live-mainnet-ledger.json";
export const LIVE_LEDGER_ROUTE = "/live-ledger";
export const SOLANA_DERIVED_EVM = "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";
export const SOLANA_DEPLOY_WALLET = "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt";
export const CREATE2_FACTORY = "0x4e59b44847b379578588920cA78FbF26c0B4956C";
export const L1_USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";

export const LIVE_LEDGER_RPC = {
  ethereum: "https://ethereum.publicnode.com",
  zksync: "https://mainnet.era.zksync.io",
  base: "https://mainnet.base.org",
} as const;

export type LedgerClass = "spendable_if_keyed" | "inventory_only" | "ledger_only" | "empty";

export type LedgerAccount = {
  address: string;
  role: string;
  chain: "ethereum" | "zksync" | "base" | "solana";
  chainId: number;
  wei: string;
  eth: number;
  usd: number;
  hasCode: boolean;
  classification: LedgerClass;
};

export type LedgerAnchorPlan = {
  action: "post_hash" | "skip";
  executable: boolean;
  blocker: string | null;
  detail: string;
};

export type LiveMainnetLedger = {
  kind: "live-mainnet-ledger";
  version: "1.0.0";
  updatedAt: string;
  network: "mainnet";
  mode: "dry-run" | "live";
  hash: string;
  heads: {
    ethereumBlock: number | null;
    zksyncBlock: number | null;
    baseBlock: number | null;
    l1BaseFeeWei: string;
    l1Gwei: number;
  };
  accounts: LedgerAccount[];
  tokens: Array<{ chain: string; token: string; address: string; raw: string; usd: number }>;
  totals: {
    nativeEth: number;
    nativeUsd: number;
    vacuumWellEth: number;
    vacuumWellUsd: number;
    ghostGalleonEth: number;
    ghostGalleonSpendable: false;
  };
  berth: { address: string; wei: string; hasCode: boolean; empty: boolean };
  wormholeOwnOps: number;
  operator: { address: string; l1Wei: string; canBroadcast: boolean };
  signer: { present: boolean; source: string | null; address: string | null };
  anchor: LedgerAnchorPlan;
  honesty: {
    liveRpc: true;
    doesNotMintCanonicalBooty: true;
    cannotBroadcastWithoutGas: true;
    note: string;
  };
  note: string;
};

export function classifyAccount(input: {
  wei: bigint;
  hasCode: boolean;
  role: string;
}): LedgerClass {
  if (input.role === "ghost_galleon") return "ledger_only";
  if (input.wei <= 0n) return input.hasCode ? "inventory_only" : "empty";
  return "spendable_if_keyed";
}

export function ledgerHash(payload: Omit<LiveMainnetLedger, "hash"> | Record<string, unknown>): string {
  const { hash: _omit, ...rest } = payload as { hash?: unknown } & Record<string, unknown>;
  void _omit;
  const canonical = JSON.stringify(rest);
  return keccak256(stringToHex(canonical));
}

export function planLedgerAnchor(input: {
  live: boolean;
  signerAddress?: string | null;
  operatorL1Wei: bigint;
  postCostWei: bigint;
}): LedgerAnchorPlan {
  if (!input.live) {
    return {
      action: "post_hash",
      executable: false,
      blocker: "dry_run_default",
      detail: "Ledger is live-read from mainnet RPCs. Hash post stays dry-run until LEDGER_LIVE + gas.",
    };
  }
  const signer = (input.signerAddress ?? "").trim().toLowerCase();
  if (!signer) {
    return {
      action: "post_hash",
      executable: false,
      blocker: "signer_missing",
      detail: "LEDGER_LIVE set but no own signer — fail-closed, no broadcast.",
    };
  }
  if (input.operatorL1Wei < input.postCostWei) {
    return {
      action: "post_hash",
      executable: false,
      blocker: "operator_l1_empty",
      detail: "Operator L1 ETH cannot cover a ledger-hash tx — fail-closed.",
    };
  }
  return {
    action: "post_hash",
    executable: true,
    blocker: null,
    detail: "Own signer + L1 gas — runner may post keccak of this ledger as calldata.",
  };
}

function envDict(): Record<string, string | undefined> {
  try {
    return typeof process !== "undefined" && process.env ? process.env : {};
  } catch {
    return {};
  }
}

export function isLedgerLive(
  env: Record<string, string | undefined> = envDict(),
): boolean {
  return env.LEDGER_LIVE === "1" || env.LEDGER_LIVE === "true";
}

export function buildLiveMainnetLedger(input: {
  updatedAt?: string;
  live?: boolean;
  signerPresent?: boolean;
  signerSource?: string | null;
  signerAddress?: string | null;
  ethereumBlock?: number | null;
  zksyncBlock?: number | null;
  baseBlock?: number | null;
  l1BaseFeeWei?: bigint;
  accounts: Array<{
    address: string;
    role: string;
    chain: LedgerAccount["chain"];
    chainId: number;
    wei: bigint;
    hasCode?: boolean;
  }>;
  usdcRaw?: bigint;
  wormholeOwnOps?: number;
  ethUsd?: number;
}): LiveMainnetLedger {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const accounts: LedgerAccount[] = input.accounts.map((a) => {
    const eth = weiToEth(a.wei);
    return {
      address: a.address,
      role: a.role,
      chain: a.chain,
      chainId: a.chainId,
      wei: a.wei.toString(),
      eth,
      usd: roundUsd(ethToUsd(eth, ethUsd)),
      hasCode: !!a.hasCode,
      classification: classifyAccount({ wei: a.wei, hasCode: !!a.hasCode, role: a.role }),
    };
  });

  const nativeWei = accounts
    .filter((a) => a.classification === "spendable_if_keyed")
    .reduce((n, a) => n + parseWei(a.wei), 0n);
  const nativeEth = weiToEth(nativeWei);
  const vacuum = parseWei(LAST_VACUUM_NET_WEI);
  const berth = accounts.find((a) => a.address.toLowerCase() === FLYWHEEL_BERTH.toLowerCase());
  const operator = accounts.find(
    (a) => a.address.toLowerCase() === SOLANA_DERIVED_EVM.toLowerCase() && a.chain === "ethereum",
  );
  const operatorWei = parseWei(operator?.wei ?? "0");
  const usdcRaw = input.usdcRaw ?? 0n;
  const usdcUsd = Number(usdcRaw) / 1e6;
  const l1Fee = input.l1BaseFeeWei ?? 0n;
  const postCost = l1Fee * 21_000n;
  const signerAddress = input.signerAddress ?? null;
  const live = !!input.live;
  const anchor = planLedgerAnchor({
    live,
    signerAddress,
    operatorL1Wei: operatorWei,
    postCostWei: postCost > 0n ? postCost : 1n,
  });

  const unsigned: Omit<LiveMainnetLedger, "hash"> = {
    kind: "live-mainnet-ledger",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    network: "mainnet",
    mode: live ? "live" : "dry-run",
    heads: {
      ethereumBlock: input.ethereumBlock ?? null,
      zksyncBlock: input.zksyncBlock ?? null,
      baseBlock: input.baseBlock ?? null,
      l1BaseFeeWei: l1Fee.toString(),
      l1Gwei: Number(l1Fee) / 1e9,
    },
    accounts,
    tokens:
      usdcRaw > 0n
        ? [{ chain: "ethereum", token: "USDC", address: SKYNT_PORTFOLIO_EVM, raw: usdcRaw.toString(), usd: roundUsd(usdcUsd) }]
        : [],
    totals: {
      nativeEth,
      nativeUsd: roundUsd(ethToUsd(nativeEth, ethUsd) + (usdcRaw > 0n ? usdcUsd : 0)),
      vacuumWellEth: weiToEth(vacuum),
      vacuumWellUsd: roundUsd(ethToUsd(weiToEth(vacuum), ethUsd)),
      ghostGalleonEth: CANONICAL_BOOTY_ETH,
      ghostGalleonSpendable: false,
    },
    berth: {
      address: FLYWHEEL_BERTH,
      wei: berth?.wei ?? "0",
      hasCode: !!berth?.hasCode,
      empty: !berth || (berth.wei === "0" && !berth.hasCode),
    },
    wormholeOwnOps: input.wormholeOwnOps ?? 0,
    operator: {
      address: SOLANA_DERIVED_EVM,
      l1Wei: operatorWei.toString(),
      canBroadcast: operatorWei > postCost && postCost > 0n && !!signerAddress,
    },
    signer: {
      present: !!input.signerPresent,
      source: input.signerSource ?? null,
      address: signerAddress,
    },
    anchor,
    honesty: {
      liveRpc: true,
      doesNotMintCanonicalBooty: true,
      cannotBroadcastWithoutGas: true,
      note: "This ledger is a live RPC snapshot. 137 ETH stays ledger-only. Operator 0xf8F3… must hold L1 ETH to post the hash on-chain.",
    },
    note: operatorWei === 0n
      ? "Arrr — mainnet is read live. Dust is real; the operator has 0 L1 ETH so nothing broadcasts. 137 ETH is not here."
      : "Arrr — mainnet is read live. Anchor post still needs LEDGER_LIVE + gas.",
  };

  return { ...unsigned, hash: ledgerHash(unsigned) };
}

export function documentedLiveSubjects(): Array<{ address: string; role: string; chain: LedgerAccount["chain"]; chainId: number }> {
  return [
    { address: TREASURE_VAULT, role: "treasure_vault", chain: "ethereum", chainId: 1 },
    { address: SKYNT_PORTFOLIO_EVM, role: "skynt_portfolio", chain: "ethereum", chainId: 1 },
    { address: SOLANA_DERIVED_EVM, role: "operator", chain: "ethereum", chainId: 1 },
    { address: FLYWHEEL_BERTH, role: "create2_berth", chain: "ethereum", chainId: 1 },
    { address: opReturnLast20(), role: "excal_opreturn", chain: "ethereum", chainId: 1 },
    { address: EXCAL_CREATE2_PREDICTED, role: "excal_create2", chain: "ethereum", chainId: 1 },
    { address: TREASURE_VAULT, role: "treasure_vault", chain: "zksync", chainId: 324 },
    { address: SKYNT_PORTFOLIO_EVM, role: "skynt_portfolio", chain: "zksync", chainId: 324 },
    { address: SOLANA_DERIVED_EVM, role: "operator", chain: "zksync", chainId: 324 },
    { address: TREASURE_VAULT, role: "treasure_vault", chain: "base", chainId: 8453 },
    { address: SKYNT_PORTFOLIO_EVM, role: "skynt_portfolio", chain: "base", chainId: 8453 },
    { address: SOLANA_DERIVED_EVM, role: "operator", chain: "base", chainId: 8453 },
  ];
}

export {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  TREASURE_VAULT,
  SKYNT_PORTFOLIO_EVM,
  FLYWHEEL_BERTH,
};
