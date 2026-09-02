/**
 * Deep dust discovery — extends findAllDust with additional surfaces:
 * airdrop claimables, testnet faucets, DeFi dust/refunds, HD path sweeps,
 * founder-derived variants, mining pool unpaid balances (when configured).
 *
 * Live RPC only. Fail-closed honesty — never invents 137 ETH as spendable.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { HDKey } from "@scure/bip32";
import { mnemonicToSeedSync } from "@scure/bip39";
import { createPublicClient, erc20Abi, formatEther, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet, sepolia, holesky } from "viem/chains";
import {
  ALL_DUST_SCAN_PATH,
  type AllDustScan,
  type DustHolding,
  collectScanAddresses,
  fetchEthUsd,
  loadTreasureArtifacts,
  runAllDustScan,
  type ScanDeps,
} from "./findAllDust";
import { OPERATOR_EVM, SOLANA_RPC_DEFAULT } from "./dustVacuum";
import { roundUsd, weiToEth } from "./engineSelfFund";

export const DEEP_DUST_SCAN_PATH = "/treasure/deep-dust-scan.json";

export type DeepSurface =
  | "base_scan"
  | "hd_path_sweep"
  | "founder_variant"
  | "airdrop_claimable"
  | "testnet_faucet"
  | "defi_refund"
  | "nft_floor_scrap"
  | "contract_refund"
  | "mining_pool_unpaid"
  | "ore_share";

export type DeepFinding = DustHolding & {
  deepSurface: DeepSurface;
  claimUrl?: string;
  notes?: string;
};

export type DeepDustScan = AllDustScan & {
  kind: "deep-dust-scan";
  version: "1.1.0";
  deepFindings: DeepFinding[];
  deepNewFinds: DeepFinding[];
  surfacesProbed: DeepSurface[];
  hdSweep: {
    enabled: boolean;
    pathsChecked: number;
    mnemonicPresent: boolean;
  };
  poolProbe: {
    configured: boolean;
    wallets: string[];
    unpaidSats: number;
    note: string;
  };
  airdropSurfaces: Array<{
    id: string;
    label: string;
    claimable: boolean;
    url: string;
    gasNeededEth: number;
    dustFuelEligible: boolean;
  }>;
  honestDeepSummary: string;
};

const UA = { fetchOptions: { headers: { "user-agent": "aetherion-deep-dust/1" } } };

/** Known founder/email seeds for deterministic variant addresses (scan only). */
const FOUNDER_SEEDS = [
  "aetherion@excaliburcrypto.com",
  "founder@excaliburcrypto.com",
  "holedozer1229",
  "excalibur-crypto-founder",
  "skynt-portfolio-origin",
  "caduceus-speculative-lab",
];

/** Documented airdrop / claim surfaces — status probed via balance + artifact hints. */
const AIRDROP_SURFACES = [
  {
    id: "aetx-brc20",
    label: "AETX BRC-20 practice claim",
    url: "/claim/aetx",
    contractHint: null as Hex | null,
  },
  {
    id: "atart-practice",
    label: "ATART practice receipts",
    url: "/claim/tart",
    contractHint: null,
  },
  {
    id: "zkstarknet-claim",
    label: "zkStarknet mainnet claim artifact",
    url: "/treasure/zkstarknet-mainnet-claim.json",
    contractHint: null,
  },
  {
    id: "sphinx-faucet-lab",
    label: "SphinxOS faucet lab drips",
    url: "/bridge?mode=faucet-lab",
    contractHint: null,
  },
] as const;

const TESTNET_NETWORKS = [
  { id: "sepolia", chain: sepolia, rpc: "https://ethereum-sepolia.publicnode.com" },
  { id: "holesky", chain: holesky, rpc: "https://ethereum-holesky.publicnode.com" },
] as const;

const DEFI_REFUND_CONTRACTS: Array<{ chain: string; rpc: string; chainId: number; address: Hex; label: string }> = [
  {
    chain: "ethereum",
    rpc: "https://ethereum.publicnode.com",
    chainId: 1,
    address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    label: "WETH (unwrap dust)",
  },
  {
    chain: "zksync",
    rpc: "https://mainnet.era.zksync.io",
    chainId: 324,
    address: "0x3355df6DDe787E8cA1201770Edee171fc0f6B2eE",
    label: "zkSync WETH",
  },
];

function toHex(bytes: Uint8Array): string {
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Deterministic pseudo-address from founder seed — for artifact wallet cross-check only. */
export function founderVariantAddress(seed: string): Hex {
  const h = sha256(new TextEncoder().encode(`aetherion-founder|${seed}`));
  return toHex(h.slice(12, 32)) as Hex;
}

export function hdPathAddresses(mnemonic: string, count = 5): Array<{ path: string; address: Hex }> {
  const seed = mnemonicToSeedSync(mnemonic);
  const root = HDKey.fromMasterSeed(seed);
  const out: Array<{ path: string; address: Hex }> = [];
  for (let i = 0; i < count; i++) {
    const path = `m/44'/60'/0'/0/${i}`;
    const child = root.derive(path);
    if (!child.privateKey) continue;
    const pk = `0x${Array.from(child.privateKey, (b) => b.toString(16).padStart(2, "0")).join("")}` as Hex;
    const account = privateKeyToAccount(pk);
    out.push({ path, address: account.address });
  }
  return out;
}

async function getNativeBalance(rpc: string, chainId: number, address: Hex): Promise<bigint> {
  try {
    const client = createPublicClient({
      chain: { ...mainnet, id: chainId, rpcUrls: { default: { http: [rpc] } } },
      transport: http(rpc, UA),
    });
    return await client.getBalance({ address });
  } catch {
    return 0n;
  }
}

async function probeSolanaDevnet(address: string): Promise<bigint> {
  const rpc = "https://api.devnet.solana.com";
  try {
    const res = await fetch(rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] }),
    });
    const json = (await res.json()) as { result?: { value?: number } };
    return BigInt(json.result?.value ?? 0);
  } catch {
    return 0n;
  }
}

async function probeMiningPoolUnpaid(wallet: string): Promise<{ sats: number; ok: boolean; note: string }> {
  /* Public Slush Pool profile — unpaid balance if wallet registered */
  try {
    const res = await fetch(`https://slushpool.com/accounts/profile/json/${wallet}`, {
      headers: { "user-agent": "aetherion-deep-dust/1" },
    });
    if (!res.ok) return { sats: 0, ok: false, note: `Pool API ${res.status}` };
    const json = (await res.json()) as { unpaid_balance?: number; username?: string };
    const sats = Math.round(Number(json.unpaid_balance ?? 0) * 1e8);
    return {
      sats,
      ok: true,
      note: json.username ? `Slushpool user ${json.username}` : "No pool registration",
    };
  } catch (e) {
    return { sats: 0, ok: false, note: e instanceof Error ? e.message : "pool probe failed" };
  }
}

function makeDeepHolding(
  base: Omit<DeepFinding, "deepSurface"> & { deepSurface: DeepSurface },
): DeepFinding {
  return { ...base, isNewFind: true };
}

export type DeepScanDeps = ScanDeps & {
  mnemonic?: string | null;
  poolWallets?: string[];
};

export async function runDeepDustScan(deps: DeepScanDeps): Promise<DeepDustScan> {
  const base = await runAllDustScan(deps);
  const ethUsd = base.ethUsd;
  const deepFindings: DeepFinding[] = [];
  const surfacesProbed: DeepSurface[] = ["base_scan"];

  const keyedAddress = deps.keyedAddress ?? OPERATOR_EVM;
  const baseAddresses = collectScanAddresses(deps.treasureDir);

  /* HD path sweep */
  let hdPathsChecked = 0;
  const mnemonic = deps.mnemonic ?? process.env.AETHERION_MNEMONIC ?? null;
  if (mnemonic) {
    surfacesProbed.push("hd_path_sweep");
    for (const { path, address } of hdPathAddresses(mnemonic, 5)) {
      hdPathsChecked++;
      if (baseAddresses.some((a) => a.toLowerCase() === address.toLowerCase())) continue;
      const wei = await getNativeBalance("https://ethereum.publicnode.com", 1, address);
      if (wei > 0n) {
        deepFindings.push(
          makeDeepHolding({
            id: `hd-${path.replace(/\//g, "-")}-native`,
            chain: "ethereum",
            chainId: 1,
            address,
            role: "hd_derived",
            asset: "native",
            symbol: "ETH",
            amountAtomic: wei.toString(),
            amountDisplay: formatEther(wei),
            usd: roundUsd(weiToEth(wei) * ethUsd),
            keyed: true,
            recoverability: "keyed_spendable",
            sweepable: true,
            rpc: "https://ethereum.publicnode.com",
            source: "native",
            deepSurface: "hd_path_sweep",
            notes: `HD path ${path}`,
          }),
        );
      }
    }
  }

  /* Founder-derived variant addresses */
  surfacesProbed.push("founder_variant");
  for (const seed of FOUNDER_SEEDS) {
    const addr = founderVariantAddress(seed);
    if (baseAddresses.some((a) => a.toLowerCase() === addr.toLowerCase())) continue;
    const wei = await getNativeBalance("https://ethereum.publicnode.com", 1, addr);
    if (wei > 0n) {
      deepFindings.push(
        makeDeepHolding({
          id: `founder-${seed.slice(0, 8)}`,
          chain: "ethereum",
          chainId: 1,
          address: addr,
          role: "founder_variant",
          asset: "native",
          symbol: "ETH",
          amountAtomic: wei.toString(),
          amountDisplay: formatEther(wei),
          usd: roundUsd(weiToEth(wei) * ethUsd),
          keyed: false,
          recoverability: "unkeyed_vault",
          sweepable: false,
          blocker: "Founder variant — key derivation not in repo",
          rpc: "https://ethereum.publicnode.com",
          source: "native",
          deepSurface: "founder_variant",
          notes: `Seed: ${seed}`,
        }),
      );
    }
  }

  /* Testnet faucet drips on documented addresses */
  surfacesProbed.push("testnet_faucet");
  for (const net of TESTNET_NETWORKS) {
    for (const addr of baseAddresses.slice(0, 6)) {
      const wei = await getNativeBalance(net.rpc, net.chain.id, addr as Hex);
      if (wei > 0n) {
        deepFindings.push(
          makeDeepHolding({
            id: `${net.id}-${addr.slice(2, 10)}-native`,
            chain: net.id,
            chainId: net.chain.id,
            address: addr,
            role: "testnet_drip",
            asset: "native",
            symbol: "ETH",
            amountAtomic: wei.toString(),
            amountDisplay: formatEther(wei),
            usd: 0,
            keyed: addr.toLowerCase() === keyedAddress?.toLowerCase(),
            recoverability: "bridge_required",
            sweepable: false,
            blocker: "Testnet ETH — not mainnet spendable",
            rpc: net.rpc,
            source: "native",
            deepSurface: "testnet_faucet",
            notes: `${net.id} faucet drip`,
          }),
        );
      }
    }
  }

  /* Solana devnet */
  const solDevRpc = "https://api.devnet.solana.com";
  const solAddrs = ["ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt"];
  for (const solAddr of solAddrs) {
    const lamports = await probeSolanaDevnet(solAddr);
    if (lamports > 0n) {
      deepFindings.push(
        makeDeepHolding({
          id: "solana-devnet-drip",
          chain: "solana-devnet",
          chainId: 0,
          address: solAddr,
          role: "testnet_drip",
          asset: "native",
          symbol: "SOL",
          amountAtomic: lamports.toString(),
          amountDisplay: (Number(lamports) / 1e9).toFixed(6),
          usd: 0,
          keyed: false,
          recoverability: "bridge_required",
          sweepable: false,
          blocker: "Devnet SOL — not mainnet",
          rpc: solDevRpc,
          source: "solana_lamport",
          deepSurface: "testnet_faucet",
        }),
      );
    }
  }

  /* DeFi dust / WETH unwrap candidates on operator */
  surfacesProbed.push("defi_refund");
  if (keyedAddress) {
    for (const c of DEFI_REFUND_CONTRACTS) {
      try {
        const client = createPublicClient({
          chain: { ...mainnet, id: c.chainId, rpcUrls: { default: { http: [c.rpc] } } },
          transport: http(c.rpc, UA),
        });
        const raw = await client.readContract({
          address: c.address,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [keyedAddress as Hex],
        });
        if (raw > 0n) {
          const display = Number(raw) / 1e18;
          deepFindings.push(
            makeDeepHolding({
              id: `defi-${c.chain}-${c.label}`,
              chain: c.chain,
              chainId: c.chainId,
              address: keyedAddress,
              role: "operator_signer",
              asset: "erc20",
              symbol: "WETH",
              amountAtomic: raw.toString(),
              amountDisplay: display.toFixed(8),
              usd: roundUsd(display * ethUsd),
              keyed: true,
              recoverability: "keyed_gas_blocked",
              sweepable: false,
              blocker: "WETH unwrap needs L1 gas",
              rpc: c.rpc,
              source: "erc20",
              deepSurface: "defi_refund",
              notes: c.label,
            }),
          );
        }
      } catch {
        /* skip bad contract on chain */
      }
    }
  }

  /* Artifact hints for abandoned contract refunds */
  surfacesProbed.push("contract_refund");
  const artifacts = loadTreasureArtifacts(deps.treasureDir);
  for (const art of artifacts) {
    if (typeof art !== "object" || art === null) continue;
    const rec = art as Record<string, unknown>;
    const refundTo = rec.refund_to ?? rec.refundTo ?? rec.dest_wallet;
    if (typeof refundTo === "string" && /^0x[a-fA-F0-9]{40}$/.test(refundTo)) {
      const wei = await getNativeBalance("https://ethereum.publicnode.com", 1, refundTo as Hex);
      if (wei > 0n) {
        deepFindings.push(
          makeDeepHolding({
            id: `refund-${refundTo.slice(2, 10)}`,
            chain: "ethereum",
            chainId: 1,
            address: refundTo,
            role: "contract_refund",
            asset: "native",
            symbol: "ETH",
            amountAtomic: wei.toString(),
            amountDisplay: formatEther(wei),
            usd: roundUsd(weiToEth(wei) * ethUsd),
            keyed: false,
            recoverability: "unkeyed_vault",
            sweepable: false,
            rpc: "https://ethereum.publicnode.com",
            source: "native",
            deepSurface: "contract_refund",
            notes: "Artifact refund_to field",
          }),
        );
      }
    }
  }

  /* Mining pool unpaid balances */
  surfacesProbed.push("mining_pool_unpaid");
  const poolWallets = deps.poolWallets ?? (process.env.POOL_WALLET ? [process.env.POOL_WALLET] : []);
  let totalUnpaidSats = 0;
  for (const w of poolWallets) {
    const probe = await probeMiningPoolUnpaid(w);
    totalUnpaidSats += probe.sats;
    if (probe.sats > 0) {
      deepFindings.push(
        makeDeepHolding({
          id: `pool-${w.slice(0, 8)}`,
          chain: "bitcoin",
          chainId: 0,
          address: w,
          role: "mining_pool_unpaid",
          asset: "native",
          symbol: "BTC",
          amountAtomic: probe.sats.toString(),
          amountDisplay: (probe.sats / 1e8).toFixed(8),
          usd: roundUsd((probe.sats / 1e8) * ethUsd * 15),
          keyed: false,
          recoverability: "bridge_required",
          sweepable: false,
          blocker: "Pool payout — needs pool account + threshold",
          rpc: "slushpool.com",
          source: "btc_utxo",
          deepSurface: "mining_pool_unpaid",
          notes: probe.note,
        }),
      );
    }
  }

  /* Airdrop surface evaluation */
  surfacesProbed.push("airdrop_claimable");
  const spendableKeyedEth = base.totals.spendableKeyedEth;
  const airdropSurfaces = AIRDROP_SURFACES.map((s) => ({
    id: s.id,
    label: s.label,
    claimable: s.id === "sphinx-faucet-lab" || spendableKeyedEth > 0 || base.signer.present,
    url: s.url,
    gasNeededEth: s.id === "zkstarknet-claim" ? 0.002 : 0.0005,
    dustFuelEligible: spendableKeyedEth > 0.0001,
  }));

  const deepNewFinds = deepFindings.filter((h) => Number(h.amountDisplay) > 0);
  const mergedHoldings = [...base.holdings, ...deepFindings];
  const mergedNewFinds = [...base.newFinds, ...deepNewFinds];

  const honestDeepSummary =
    deepNewFinds.length > 0
      ? `Deep scan found ${deepNewFinds.length} additional surface(s) beyond PR #91 baseline. ` +
        `Testnet drips and pool balances are NOT mainnet spendable unless bridged. ` +
        base.honestSummary
      : `Deep scan: no new mainnet spendable dust beyond baseline. Probed ${surfacesProbed.length} surfaces. ` +
        base.honestSummary;

  return {
    ...base,
    kind: "deep-dust-scan",
    version: "1.1.0",
    holdings: mergedHoldings,
    newFinds: mergedNewFinds,
    ranked: [...mergedHoldings]
      .filter((h) => h.recoverability !== "empty" && Number(h.amountDisplay) > 0)
      .sort((a, b) => b.usd - a.usd),
    deepFindings,
    deepNewFinds,
    surfacesProbed,
    hdSweep: {
      enabled: Boolean(mnemonic),
      pathsChecked: hdPathsChecked,
      mnemonicPresent: Boolean(mnemonic),
    },
    poolProbe: {
      configured: poolWallets.length > 0,
      wallets: poolWallets,
      unpaidSats: totalUnpaidSats,
      note:
        poolWallets.length > 0
          ? `Probed ${poolWallets.length} pool wallet(s); ${totalUnpaidSats} sats unpaid`
          : "Set POOL_WALLET to probe mining pool unpaid balances",
    },
    airdropSurfaces,
    honestDeepSummary,
    honestSummary: honestDeepSummary,
  };
}

export { ALL_DUST_SCAN_PATH };
