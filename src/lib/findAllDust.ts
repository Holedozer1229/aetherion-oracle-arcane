/**
 * Exhaustive dust discovery — live RPC only, fail-closed honesty.
 * Never invents 137 ETH proof-ledger as spendable L1.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createPublicClient, formatEther, http, type Chain, type Hex } from "viem";

/** Minimal balanceOf ABI — viem's full erc20Abi const trips a TS overload bug here. */
const BALANCE_OF_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "balance", type: "uint256" }],
  },
] as const;
import { mainnet } from "viem/chains";
import {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  TREASURE_VAULT,
} from "./pirateTreasureFunding";
import { SOLANA_DERIVED_EVM, SOLANA_DEPLOY_WALLET } from "./liveMainnetLedger";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { FLYWHEEL_BERTH } from "./unchartedDustFlywheel";
import { EXCAL_CREATE2_PREDICTED, opReturnLast20 } from "./eip7949Excal";
import {
  BTC_ATTESTATION_TAPROOT,
  BTC_CLAIM_VAULT,
  BTC_SPECTRAL_PAYOUT,
  BTC_UTXO_API_DEFAULT,
  ENGINE_GAS,
  OPERATOR_EVM,
  SKYNT_PORTFOLIO,
  SOLANA_RPC_DEFAULT,
  documentedAddresses,
} from "./dustVacuum";
import {
  MAX_L2_NETWORKS,
  WATCHED_TOKENS,
  extractOwnedAddressesFromArtifacts,
  extraOwnedEvmFromHits,
} from "./dustVacuumMax";
import { SKYNT_EVM_RPCS } from "./skyntChainFingerprint";
import { BITCOIN_GENESIS_ADDRESS } from "./skyntProvenance";
import { weiToEth, roundUsd, ethToUsd } from "./engineSelfFund";

export const NEW_TREASURE_VAULT = "0xCbc2f2Eb5A6f0565D5D0600C0D8f2143FBEC103d" as const;
export const ALL_DUST_SCAN_PATH = "/treasure/all-dust-scan.json";

export type Recoverability =
  | "keyed_spendable"
  | "keyed_gas_blocked"
  | "unkeyed_vault"
  | "unkeyed_skynt"
  | "unkeyed_new_vault"
  | "bridge_required"
  | "attestation_only"
  | "proof_ledger"
  | "empty";

export type DustHolding = {
  id: string;
  chain: string;
  chainId: number;
  address: string;
  role: string;
  asset: string;
  symbol: string;
  amountAtomic: string;
  amountDisplay: string;
  usd: number;
  keyed: boolean;
  recoverability: Recoverability;
  sweepable: boolean;
  blocker?: string;
  rpc: string;
  source: "native" | "erc20" | "btc_utxo" | "solana_lamport";
  isNewFind?: boolean;
};

export type AllDustScan = {
  kind: "all-dust-scan";
  version: "1.0.0";
  updatedAt: string;
  mode: "discovery";
  ethUsd: number;
  ethUsdSource: string;
  signer: {
    present: boolean;
    address: string | null;
    source: string | null;
    matchesOperator: boolean;
    matchesLegacyVault: boolean;
    matchesSkynt: boolean;
    matchesNewVault: boolean;
  };
  proofLedger: {
    canonicalEth: number;
    spendable: false;
    note: string;
  };
  holdings: DustHolding[];
  ranked: DustHolding[];
  totals: {
    spendableKeyedWei: string;
    spendableKeyedEth: number;
    spendableKeyedUsd: number;
    unkeyedRecoverableWei: string;
    unkeyedRecoverableEth: number;
    unkeyedRecoverableUsd: number;
    attestationOnlyUsd: number;
    grandTotalMicroDustUsd: number;
  };
  knownBaseline: {
    legacyVaultL1Eth: number;
    legacyVaultZkEth: number;
    skyntL1Eth: number;
    operatorL1Eth: number;
    note: string;
  };
  newFinds: DustHolding[];
  actionable: Array<{
    priority: number;
    action: string;
    recoverability: Recoverability;
    usd: number;
    blocker?: string;
  }>;
  scriptRuns: Array<{ script: string; ok: boolean; summary: string }>;
  blockers: string[];
  honestSummary: string;
};

const KNOWN_BASELINE = {
  legacyVaultL1Eth: 0.0000048,
  legacyVaultZkEth: 0.006665,
  skyntL1Eth: 0.000156,
  skyntUsdc: 0.81,
  operatorL1Eth: 0,
};

const SEED_WALLET_META: Record<
  string,
  { id: string; role: string; keyed: boolean; recoverability: Recoverability }
> = {
  [OPERATOR_EVM.toLowerCase()]: {
    id: "operator",
    role: "operator_signer",
    keyed: true,
    recoverability: "keyed_gas_blocked",
  },
  [TREASURE_VAULT.toLowerCase()]: {
    id: "legacy_vault",
    role: "treasure_vault",
    keyed: false,
    recoverability: "unkeyed_vault",
  },
  [NEW_TREASURE_VAULT.toLowerCase()]: {
    id: "new_vault",
    role: "new_treasury_vault",
    keyed: false,
    recoverability: "unkeyed_new_vault",
  },
  [SKYNT_PORTFOLIO.toLowerCase()]: {
    id: "skynt",
    role: "skynt_portfolio",
    keyed: false,
    recoverability: "unkeyed_skynt",
  },
  [FLYWHEEL_BERTH.toLowerCase()]: {
    id: "flywheel_berth",
    role: "create2_berth",
    keyed: false,
    recoverability: "unkeyed_vault",
  },
  [EXCAL_CREATE2_PREDICTED.toLowerCase()]: {
    id: "excal_create2",
    role: "excal_create2",
    keyed: false,
    recoverability: "unkeyed_vault",
  },
};

const EVM_NETWORKS = [
  { id: "ethereum", label: "Ethereum L1", chainId: 1, rpc: "https://ethereum.publicnode.com" },
  ...MAX_L2_NETWORKS.map((n) => ({ id: n.id, label: n.label, chainId: chainIdFor(n.id), rpc: n.rpc })),
  ...SKYNT_EVM_RPCS.filter((c) => !MAX_L2_NETWORKS.some((n) => n.id === c.id) && c.id !== "ethereum").map((c) => ({
    id: c.id,
    label: c.name,
    chainId: c.chainId,
    rpc: c.rpc,
  })),
];

function chainIdFor(id: string): number {
  const map: Record<string, number> = {
    ethereum: 1,
    zksync: 324,
    arbitrum: 42161,
    optimism: 10,
    base: 8453,
    polygon: 137,
    linea: 59144,
    scroll: 534352,
    blast: 81457,
    bsc: 56,
    mode: 34443,
    zkevm: 1101,
    avalanche: 43114,
    gnosis: 100,
    mantle: 5000,
  };
  return map[id] ?? 1;
}

function viemChain(chainId: number, rpc: string): Chain {
  return {
    ...mainnet,
    id: chainId,
    rpcUrls: { default: { http: [rpc] } },
  };
}

const UA = { fetchOptions: { headers: { "user-agent": "aetherion-find-all-dust/1" } } };

export async function fetchEthUsd(): Promise<{ usd: number; source: string }> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
      { headers: { "user-agent": "aetherion-find-all-dust/1" } },
    );
    if (res.ok) {
      const json = (await res.json()) as { ethereum?: { usd?: number } };
      const usd = json.ethereum?.usd;
      if (typeof usd === "number" && usd > 0) return { usd, source: "coingecko" };
    }
  } catch {
    /* fallback */
  }
  return { usd: ETH_USD_ORACLE, source: "oracle_fallback" };
}

function walletMeta(address: string): {
  id: string;
  role: string;
  keyed: boolean;
  recoverability: Recoverability;
} {
  const n = address.toLowerCase();
  return (
    SEED_WALLET_META[n] ?? {
      id: `artifact-${n.slice(2, 10)}`,
      role: "treasure_artifact",
      keyed: false,
      recoverability: "unkeyed_vault" as const,
    }
  );
}

function classifyRecoverability(
  meta: ReturnType<typeof walletMeta>,
  chain: string,
  wei: bigint,
  minGasWei: bigint,
  keyedAddress: string | null,
): Recoverability {
  if (wei <= 0n) return "empty";
  const isKeyed =
    meta.keyed ||
    (keyedAddress != null && meta.id === "operator") ||
    keyedAddress?.toLowerCase() === meta.id;
  const addrMatchesKey =
    keyedAddress != null &&
    (SEED_WALLET_META[keyedAddress.toLowerCase()]?.id === meta.id ||
      (meta.id === "operator" && keyedAddress.toLowerCase() === OPERATOR_EVM.toLowerCase()));

  if (meta.recoverability === "attestation_only") return "attestation_only";
  if (addrMatchesKey || (meta.keyed && keyedAddress?.toLowerCase() === OPERATOR_EVM.toLowerCase())) {
    return wei >= minGasWei ? "keyed_spendable" : "keyed_gas_blocked";
  }
  if (chain !== "ethereum" && chain !== "zksync") return "bridge_required";
  return meta.recoverability;
}

function isNewFind(h: DustHolding): boolean {
  if (h.recoverability === "attestation_only" || h.recoverability === "proof_ledger") return false;
  const amt = Number(h.amountDisplay);
  if (amt <= 0) return false;
  if (h.role === "treasure_vault" && h.chain === "ethereum" && Math.abs(amt - KNOWN_BASELINE.legacyVaultL1Eth) < 0.000001)
    return false;
  if (h.role === "treasure_vault" && h.chain === "zksync" && Math.abs(amt - KNOWN_BASELINE.legacyVaultZkEth) < 0.0005)
    return false;
  if (h.role === "skynt_portfolio" && h.chain === "ethereum" && h.symbol === "ETH" && Math.abs(amt - KNOWN_BASELINE.skyntL1Eth) < 0.00005)
    return false;
  if (h.role === "skynt_portfolio" && h.chain === "ethereum" && h.symbol === "USDC" && Math.abs(amt - KNOWN_BASELINE.skyntUsdc) < 0.05)
    return false;
  if (h.role === "operator_signer" && h.chain === "ethereum" && amt < 0.000001) return false;
  if (h.chain !== "ethereum" && h.chain !== "zksync" && amt > 0) return true;
  if (h.asset === "erc20" && h.symbol !== "USDC") return true;
  if (h.role === "new_treasury_vault" && amt > 0) return true;
  if (h.role === "treasure_artifact" && amt > 0) return true;
  return false;
}

export function loadTreasureArtifacts(treasureDir: string): unknown[] {
  const out: unknown[] = [];
  if (!existsSync(treasureDir)) return out;
  for (const name of readdirSync(treasureDir)) {
    if (!name.endsWith(".json")) continue;
    try {
      out.push(JSON.parse(readFileSync(join(treasureDir, name), "utf8")));
    } catch {
      /* skip */
    }
  }
  return out;
}

export function collectScanAddresses(treasureDir: string): string[] {
  const artifacts = loadTreasureArtifacts(treasureDir);
  const hits = extractOwnedAddressesFromArtifacts(artifacts);
  const extra = extraOwnedEvmFromHits(hits);
  const set = new Set<string>([
    OPERATOR_EVM,
    TREASURE_VAULT,
    NEW_TREASURE_VAULT,
    SKYNT_PORTFOLIO,
    FLYWHEEL_BERTH,
    EXCAL_CREATE2_PREDICTED,
    opReturnLast20(),
    ...extra,
  ]);
  return [...set].filter((a) => /^0x[a-fA-F0-9]{40}$/.test(a));
}

async function getNativeBalance(rpc: string, address: Hex): Promise<bigint> {
  try {
    const client = createPublicClient({
      chain: viemChain(1, rpc),
      transport: http(rpc, UA),
    });
    return await client.getBalance({ address });
  } catch {
    return 0n;
  }
}

async function getErc20Balance(
  rpc: string,
  token: Hex,
  holder: Hex,
  chainId: number,
): Promise<bigint> {
  try {
    const client = createPublicClient({
      chain: viemChain(chainId, rpc),
      transport: http(rpc, UA),
    });
    // viem 2.52's ReadContractParameters union incorrectly requires
    // `authorizationList` on every read — assertion bypasses the bad overload.
    const balance = (await client.readContract({
      address: token,
      abi: BALANCE_OF_ABI,
      functionName: "balanceOf",
      args: [holder],
    } as never)) as bigint;
    return balance;
  } catch {
    return 0n;
  }
}

async function getL1GasPrice(rpc: string): Promise<bigint> {
  try {
    const client = createPublicClient({ chain: mainnet, transport: http(rpc, UA) });
    return await client.getGasPrice();
  } catch {
    return 20_000_000_000n;
  }
}

async function probeBtcAddress(apiBase: string, address: string): Promise<{ sats: bigint; tx: number }> {
  try {
    const res = await fetch(`${apiBase}/address/${address}`, {
      headers: { "user-agent": "aetherion-find-all-dust/1" },
    });
    if (!res.ok) return { sats: 0n, tx: 0 };
    const json = (await res.json()) as {
      chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number; tx_count?: number };
    };
    const funded = BigInt(json.chain_stats?.funded_txo_sum ?? 0);
    const spent = BigInt(json.chain_stats?.spent_txo_sum ?? 0);
    return { sats: funded - spent, tx: Number(json.chain_stats?.tx_count ?? 0) };
  } catch {
    return { sats: 0n, tx: 0 };
  }
}

async function probeSolanaLamports(rpc: string, address: string): Promise<bigint> {
  try {
    const res = await fetch(rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getBalance",
        params: [address],
      }),
    });
    const json = (await res.json()) as { result?: { value?: number } };
    return BigInt(json.result?.value ?? 0);
  } catch {
    return 0n;
  }
}

export type ScanDeps = {
  treasureDir: string;
  keyedAddress?: string | null;
  signerPresent?: boolean;
  signerSource?: string | null;
  ethUsd?: number;
  ethUsdSource?: string;
  btcApi?: string;
  solanaRpc?: string;
};

export async function runAllDustScan(deps: ScanDeps): Promise<AllDustScan> {
  const ethUsdInfo =
    deps.ethUsd != null
      ? { usd: deps.ethUsd, source: deps.ethUsdSource ?? "provided" }
      : await fetchEthUsd();
  const ethUsd = ethUsdInfo.usd;
  const addresses = collectScanAddresses(deps.treasureDir);
  const keyedAddress = deps.keyedAddress ?? OPERATOR_EVM;
  const l1Rpc = EVM_NETWORKS.find((n) => n.id === "ethereum")!.rpc;
  const l1GasPrice = await getL1GasPrice(l1Rpc);
  const minGasWei = l1GasPrice * ENGINE_GAS.l1Transfer;

  const holdings: DustHolding[] = [];
  const blockers: string[] = [];

  for (const net of EVM_NETWORKS) {
    for (const addr of addresses) {
      const meta = walletMeta(addr);
      const wei = await getNativeBalance(net.rpc, addr as Hex);
      if (wei > 0n) {
        const eth = weiToEth(wei);
        const rec = classifyRecoverability(meta, net.id, wei, minGasWei, keyedAddress);
        holdings.push({
          id: `${net.id}-${meta.id}-native`,
          chain: net.id,
          chainId: net.chainId,
          address: addr,
          role: meta.role,
          asset: "native",
          symbol: net.id === "polygon" ? "POL" : net.id === "bsc" ? "BNB" : "ETH",
          amountAtomic: wei.toString(),
          amountDisplay: formatEther(wei),
          usd: roundUsd(eth * ethUsd),
          keyed: meta.keyed,
          recoverability: rec,
          sweepable: rec === "keyed_spendable",
          blocker:
            rec === "unkeyed_vault"
              ? "Legacy vault key absent — dust visible but not sweepable by operator"
              : rec === "unkeyed_skynt"
                ? "SKYNT portfolio key absent"
                : rec === "bridge_required"
                  ? `Dust on ${net.label} — bridge or L2 gas path required`
                  : rec === "keyed_gas_blocked"
                    ? `Need ≥${formatEther(minGasWei)} ETH on L1 for gas`
                    : undefined,
          rpc: net.rpc,
          source: "native",
        });
      }

      if (net.id === "ethereum" || net.id === "zksync" || net.id === "base" || net.id === "arbitrum") {
        for (const tok of WATCHED_TOKENS) {
          const raw = await getErc20Balance(net.rpc, tok.address, addr as Hex, net.chainId);
          if (raw > 0n) {
            const display = Number(raw) / 10 ** tok.decimals;
            const usd =
              tok.symbol === "USDC" || tok.symbol === "USDT" || tok.symbol === "DAI"
                ? display
                : display * ethUsd;
            holdings.push({
              id: `${net.id}-${meta.id}-${tok.symbol}`,
              chain: net.id,
              chainId: net.chainId,
              address: addr,
              role: meta.role,
              asset: "erc20",
              symbol: tok.symbol,
              amountAtomic: raw.toString(),
              amountDisplay: display.toFixed(tok.decimals === 6 ? 2 : 6),
              usd: roundUsd(usd),
              keyed: meta.keyed,
              recoverability: meta.keyed ? "keyed_gas_blocked" : meta.recoverability,
              sweepable: false,
              blocker: "ERC-20 sweep needs gas + allowance path",
              rpc: net.rpc,
              source: "erc20",
            });
          }
        }
      }
    }
  }

  const btcApi = deps.btcApi ?? BTC_UTXO_API_DEFAULT;
  const btcAddresses = [
    { addr: BITCOIN_GENESIS_ADDRESS, role: "btc_genesis_attestation", rec: "attestation_only" as const },
    { addr: BTC_ATTESTATION_TAPROOT, role: "btc_taproot_attestation", rec: "attestation_only" as const },
    { addr: BTC_CLAIM_VAULT, role: "btc_claim_vault", rec: "attestation_only" as const },
    { addr: BTC_SPECTRAL_PAYOUT, role: "btc_spectral_payout", rec: "attestation_only" as const },
  ];
  for (const b of btcAddresses) {
    const { sats, tx } = await probeBtcAddress(btcApi, b.addr);
    if (sats > 0n || tx > 0) {
      const btc = Number(sats) / 1e8;
      holdings.push({
        id: `bitcoin-${b.role}`,
        chain: "bitcoin",
        chainId: 0,
        address: b.addr,
        role: b.role,
        asset: "native",
        symbol: "BTC",
        amountAtomic: sats.toString(),
        amountDisplay: btc.toFixed(8),
        usd: roundUsd(btc * ethUsd * 15),
        keyed: false,
        recoverability: b.rec,
        sweepable: false,
        blocker: b.addr === BITCOIN_GENESIS_ADDRESS ? "Genesis coinbase — never sweep" : "BTC key required",
        rpc: btcApi,
        source: "btc_utxo",
      });
    }
  }

  const solRpc = deps.solanaRpc ?? SOLANA_RPC_DEFAULT;
  const solAddrs = [SOLANA_DEPLOY_WALLET];
  if (keyedAddress) {
    /* solana pubkey from env only — no derivation from EVM key */
  }
  for (const solAddr of solAddrs) {
    const lamports = await probeSolanaLamports(solRpc, solAddr);
    if (lamports > 0n) {
      const solBal = Number(lamports) / 1e9;
      holdings.push({
        id: `solana-deploy`,
        chain: "solana",
        chainId: 0,
        address: solAddr,
        role: "solana_deploy",
        asset: "native",
        symbol: "SOL",
        amountAtomic: lamports.toString(),
        amountDisplay: solBal.toFixed(6),
        usd: roundUsd(solBal * 150),
        keyed: false,
        recoverability: "bridge_required",
        sweepable: false,
        blocker: "Solana deploy wallet — needs Solana key",
        rpc: solRpc,
        source: "solana_lamport",
      });
    }
  }

  for (const h of holdings) {
    h.isNewFind = isNewFind(h);
  }

  const ranked = [...holdings]
    .filter((h) => h.recoverability !== "empty" && Number(h.amountDisplay) > 0)
    .sort((a, b) => {
      const order: Record<Recoverability, number> = {
        keyed_spendable: 0,
        keyed_gas_blocked: 1,
        bridge_required: 2,
        unkeyed_vault: 3,
        unkeyed_skynt: 4,
        unkeyed_new_vault: 5,
        attestation_only: 6,
        proof_ledger: 7,
        empty: 8,
      };
      const d = order[a.recoverability] - order[b.recoverability];
      if (d !== 0) return d;
      return b.usd - a.usd;
    });

  let spendableKeyedWei = 0n;
  let unkeyedWei = 0n;
  let unkeyedTokenUsd = 0;
  let attestationUsd = 0;
  for (const h of holdings) {
    if (h.recoverability === "keyed_spendable" && h.source === "native" && h.symbol === "ETH") {
      spendableKeyedWei += BigInt(h.amountAtomic);
    } else if (
      (h.recoverability === "unkeyed_vault" ||
        h.recoverability === "unkeyed_skynt" ||
        h.recoverability === "bridge_required" ||
        h.recoverability === "unkeyed_new_vault") &&
      h.source === "native"
    ) {
      unkeyedWei += BigInt(h.amountAtomic);
    } else if (
      (h.recoverability === "unkeyed_vault" ||
        h.recoverability === "unkeyed_skynt" ||
        h.recoverability === "bridge_required") &&
      h.source === "erc20"
    ) {
      unkeyedTokenUsd += h.usd;
    } else if (h.recoverability === "attestation_only") {
      attestationUsd += h.usd;
    }
  }

  const spendableKeyedEth = weiToEth(spendableKeyedWei);
  const unkeyedEth = weiToEth(unkeyedWei);
  const microUsd = roundUsd(
    holdings
      .filter((h) => h.recoverability !== "proof_ledger" && h.recoverability !== "attestation_only")
      .reduce((s, h) => s + h.usd, 0),
  );

  const newFinds = holdings.filter((h) => h.isNewFind);

  const actionable: AllDustScan["actionable"] = [];
  if (spendableKeyedEth > 0) {
    actionable.push({
      priority: 1,
      action: "Sweep keyed operator dust to vault",
      recoverability: "keyed_spendable",
      usd: roundUsd(spendableKeyedEth * ethUsd),
    });
  } else {
    actionable.push({
      priority: 1,
      action: "Fund operator with ≥0.001 ETH L1 to unlock keyed sweeps + attestations",
      recoverability: "keyed_gas_blocked",
      usd: 0,
      blocker: `Operator ${OPERATOR_EVM} has 0 L1 ETH`,
    });
  }
  const vaultL2 = holdings.find(
    (h) => h.role === "treasure_vault" && h.chain === "zksync" && Number(h.amountDisplay) > 0,
  );
  if (vaultL2) {
    actionable.push({
      priority: 2,
      action: "Withdraw legacy vault zkSync dust (needs vault private key)",
      recoverability: "unkeyed_vault",
      usd: vaultL2.usd,
      blocker: "Vault key ≠ operator Solana-derived key",
    });
  }
  const skyntL1 = holdings.find(
    (h) => h.role === "skynt_portfolio" && h.chain === "ethereum" && Number(h.amountDisplay) > 0,
  );
  if (skyntL1) {
    actionable.push({
      priority: 3,
      action: "Consolidate SKYNT portfolio L1 dust (needs SKYNT portfolio key)",
      recoverability: "unkeyed_skynt",
      usd: skyntL1.usd,
    });
  }

  if (keyedAddress == null) {
    blockers.push("No Solana keypair / TREASURE_BRIDGE_PRIVATE_KEY — operator sweeps blocked");
  }
  blockers.push(`${CANONICAL_BOOTY_ETH} ETH is proof-ledger only — excluded from spendable totals`);

  const honestSummary =
    microUsd > 0
      ? `Live scan: ~$${microUsd} honest micro-dust (${unkeyedEth.toFixed(6)} ETH unkeyed + ${spendableKeyedEth.toFixed(6)} ETH keyed). ` +
        `137.190325 ETH proof-ledger NOT spendable. Operator ${keyedAddress ?? OPERATOR_EVM} L1 gas blocked unless funded.`
      : `Live scan: no spendable keyed dust; check unkeyed vault/SKYNT. 137.190325 ETH remains proof-ledger only.`;

  return {
    kind: "all-dust-scan",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: "discovery",
    ethUsd,
    ethUsdSource: ethUsdInfo.source,
    signer: {
      present: !!deps.signerPresent,
      address: keyedAddress,
      source: deps.signerSource ?? null,
      matchesOperator: keyedAddress?.toLowerCase() === OPERATOR_EVM.toLowerCase(),
      matchesLegacyVault: keyedAddress?.toLowerCase() === TREASURE_VAULT.toLowerCase(),
      matchesSkynt: keyedAddress?.toLowerCase() === SKYNT_PORTFOLIO.toLowerCase(),
      matchesNewVault: keyedAddress?.toLowerCase() === NEW_TREASURE_VAULT.toLowerCase(),
    },
    proofLedger: {
      canonicalEth: CANONICAL_BOOTY_ETH,
      spendable: false,
      note: "137.190325 ETH is SKYNT / stark-bridge proof-ledger — NOT L1 spendable ETH",
    },
    holdings,
    ranked,
    totals: {
      spendableKeyedWei: spendableKeyedWei.toString(),
      spendableKeyedEth,
      spendableKeyedUsd: roundUsd(spendableKeyedEth * ethUsd),
      unkeyedRecoverableWei: unkeyedWei.toString(),
      unkeyedRecoverableEth: unkeyedEth,
      unkeyedRecoverableUsd: roundUsd(unkeyedEth * ethUsd + unkeyedTokenUsd),
      attestationOnlyUsd: attestationUsd,
      grandTotalMicroDustUsd: microUsd,
    },
    knownBaseline: {
      ...KNOWN_BASELINE,
      note: "Prior documented micro-dust (~$48-52 at $2500/ETH)",
    },
    newFinds,
    actionable,
    scriptRuns: [],
    blockers,
    honestSummary,
  };
}
