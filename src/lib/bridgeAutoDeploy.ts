/**
 * Wallet-connected SphinxBootyBridge deploy — user signs + pays L1 gas.
 * Default dry-run preflight; no fake txs. 137 ETH proof-ledger does NOT fund deploy.
 */

import { keccak256, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { STARK_BRIDGE_CLAIM_PATH } from "./zkStarknetClaim";
import {
  bootyWeiString,
  encodeBridgeConstructor,
  ETHEREUM_MAINNET_CHAIN_ID,
  SPHINX_BOOTY_BRIDGE_BYTECODE_PATH,
} from "./bootyInject";

export const BRIDGE_DEPLOY_ARTIFACT_PATH = "/treasure/bridge-deploy.json";
export const BRIDGE_BYTECODE_PUBLIC_PATH = "/treasure/sphinx-booty-bridge.bytecode.bin";
export const BRIDGE_DEPLOY_LS_KEY = "aetherion:sphinx-bridge-deploy";

/** Minimum L1 ETH (wei) required to attempt deploy — honest gas floor, not 137 ETH booty. */
export const MIN_DEPLOY_GAS_WEI = 5_000_000_000_000_000n; // 0.005 ETH

export const ETH_MAINNET = {
  chainId: ETHEREUM_MAINNET_CHAIN_ID,
  hexChainId: "0x1" as const,
  name: "Ethereum Mainnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://ethereum.publicnode.com"],
  blockExplorerUrls: ["https://etherscan.io"],
};

export type BridgeDeployStep = "connect" | "preflight" | "deploy" | "verify";

export type StarkBridgeArtifact = {
  stateSig: string;
  lock: {
    l2Dest: string;
    amountWei: string;
    commitment: string;
  };
  vaa: { nonce: number };
  starkProof: { traceRoot: string };
};

export type BridgeDeployPreflight = {
  ok: boolean;
  chainId: number | null;
  chainOk: boolean;
  signerAddress: string | null;
  balanceWei: bigint;
  balanceEth: number;
  balanceOk: boolean;
  bytecodePresent: boolean;
  bytecodeBytes: number;
  bytecodeHash: Hex | null;
  estimatedGas: bigint | null;
  estimatedGasEth: number | null;
  gasOk: boolean;
  stateSig: Hex | null;
  vault: string;
  bootyWei: string;
  deployDataPreview: Hex | null;
  blockers: string[];
  warnings: string[];
};

export type BridgeDeployArtifact = {
  kind: "bridge-deploy";
  version: "1.0.0";
  updatedAt: string;
  network: "ethereum-mainnet";
  chainId: number;
  status: "NOT_DEPLOYED" | "DEPLOYED" | "FAIL_CLOSED";
  deployer: string | null;
  bridgeAddress: string | null;
  deployTxHash: string | null;
  stateSig: string;
  vault: string;
  bootyWei: string;
  bytecodeHash: string | null;
  preflight: Pick<
    BridgeDeployPreflight,
    "balanceEth" | "estimatedGasEth" | "bytecodeBytes" | "blockers"
  >;
  blockers: string[];
  zkClaim: {
    pipelinePath: string;
    submitDryRun: string;
    submitLive: string;
    note: string;
  };
};

export type StoredBridgeDeploy = {
  bridgeAddress: string;
  deployTxHash: string;
  deployer: string;
  deployedAt: string;
  stateSig: string;
  vault: string;
  bootyWei: string;
  bytecodeHash: string;
  artifact: BridgeDeployArtifact;
};

function asBytes32(hex: string): Hex {
  return (hex.startsWith("0x") ? hex : `0x${hex}`) as Hex;
}

export async function fetchStarkBridgeArtifact(): Promise<StarkBridgeArtifact> {
  const res = await fetch(STARK_BRIDGE_CLAIM_PATH);
  if (!res.ok) throw new Error(`Stark bridge artifact missing (${STARK_BRIDGE_CLAIM_PATH})`);
  return res.json() as Promise<StarkBridgeArtifact>;
}

export async function fetchBridgeBytecode(): Promise<{ bytecode: Hex; bytes: number; hash: Hex }> {
  const paths = [BRIDGE_BYTECODE_PUBLIC_PATH, `/${SPHINX_BOOTY_BRIDGE_BYTECODE_PATH}`];
  for (const path of paths) {
    try {
      const res = await fetch(path);
      if (!res.ok) continue;
      const raw = (await res.text()).trim();
      const hex = (raw.startsWith("0x") ? raw : `0x${raw}`) as Hex;
      const bytes = (hex.length - 2) / 2;
      if (bytes < 100) continue;
      return { bytecode: hex, bytes, hash: keccak256(hex) };
    } catch {
      /* try next */
    }
  }
  throw new Error(
    "SphinxBootyBridge bytecode missing — run: npx solc@0.8.20 --bin contracts/SphinxBootyBridge.sol -o build/contracts",
  );
}

export function buildDeployData(
  bytecode: Hex,
  stateSig: Hex,
  vault = TREASURE_VAULT,
  bootyWei?: bigint,
): Hex {
  return encodeBridgeConstructor(bytecode, stateSig, vault as `0x${string}`, bootyWei);
}

export function defaultBridgeDeployArtifact(
  partial: Partial<BridgeDeployArtifact> = {},
): BridgeDeployArtifact {
  return {
    kind: "bridge-deploy",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    network: "ethereum-mainnet",
    chainId: ETHEREUM_MAINNET_CHAIN_ID,
    status: "NOT_DEPLOYED",
    deployer: null,
    bridgeAddress: null,
    deployTxHash: null,
    stateSig: partial.stateSig ?? "",
    vault: partial.vault ?? TREASURE_VAULT,
    bootyWei: partial.bootyWei ?? bootyWeiString(),
    bytecodeHash: partial.bytecodeHash ?? null,
    preflight: partial.preflight ?? {
      balanceEth: 0,
      estimatedGasEth: null,
      bytecodeBytes: 0,
      blockers: ["Connect wallet and run preflight"],
    },
    blockers: partial.blockers ?? [
      "137 ETH is proof-ledger only — operator needs real L1 ETH for gas.",
    ],
    zkClaim: {
      pipelinePath: "/treasure/zk-claim-pipeline.json",
      submitDryRun: "npm run zk:submit",
      submitLive: "ZK_CLAIM_LIVE=1 npm run zk:submit",
      note: "claimStarkProof requires deployed bridge with booty balance; msg.value MUST be 0.",
    },
    ...partial,
  };
}

export async function runBridgeDeployPreflight(input: {
  signerAddress: string | null;
  balanceWei: bigint;
  chainId: number | null;
  estimateGas?: (deployData: Hex, from: string) => Promise<bigint | null>;
}): Promise<BridgeDeployPreflight> {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!input.signerAddress) {
    blockers.push("Connect MetaMask or Rainbow wallet.");
  }

  const chainOk = input.chainId === ETHEREUM_MAINNET_CHAIN_ID;
  if (input.chainId != null && !chainOk) {
    blockers.push(`Switch to Ethereum mainnet (chainId=1). Current: ${input.chainId ?? "?"}.`);
  }

  const balanceOk = input.balanceWei >= MIN_DEPLOY_GAS_WEI;
  if (input.signerAddress && !balanceOk) {
    blockers.push(
      `Signer has ${formatEth(input.balanceWei)} ETH — need ≥${formatEth(MIN_DEPLOY_GAS_WEI)} ETH for deploy gas (137 ETH proof-ledger does NOT fund this).`,
    );
  }

  let bytecodePresent = false;
  let bytecodeBytes = 0;
  let bytecodeHash: Hex | null = null;
  let deployDataPreview: Hex | null = null;
  let stateSig: Hex | null = null;
  let vault = TREASURE_VAULT;
  let bootyWei = bootyWeiString();

  try {
    const stark = await fetchStarkBridgeArtifact();
    stateSig = asBytes32(stark.stateSig);
    vault = stark.lock.l2Dest;
    bootyWei = stark.lock.amountWei;
    const { bytecode, bytes, hash } = await fetchBridgeBytecode();
    bytecodePresent = true;
    bytecodeBytes = bytes;
    bytecodeHash = hash;
    deployDataPreview = buildDeployData(bytecode, stateSig, vault, BigInt(bootyWei));
  } catch (err) {
    blockers.push(err instanceof Error ? err.message : String(err));
  }

  let estimatedGas: bigint | null = null;
  let estimatedGasEth: number | null = null;
  let gasOk = false;

  if (deployDataPreview && input.signerAddress && input.estimateGas) {
    try {
      estimatedGas = await input.estimateGas(deployDataPreview, input.signerAddress);
      if (estimatedGas != null) {
        estimatedGasEth = Number(estimatedGas) / 1e18;
        gasOk = input.balanceWei >= estimatedGas * 12n / 10n; // 20% headroom
        if (!gasOk && balanceOk) {
          warnings.push(
            `Estimated gas ~${estimatedGasEth.toFixed(6)} ETH exceeds balance with headroom.`,
          );
        }
      }
    } catch (err) {
      warnings.push(`Gas estimate failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (bytecodePresent && !blockers.some((b) => /bytecode/i.test(b))) {
    warnings.push(
      `Canonical booty ${CANONICAL_BOOTY_ETH} ETH is proof-ledger only until bridge is funded after deploy.`,
    );
  }

  const ok =
    Boolean(input.signerAddress) &&
    chainOk &&
    balanceOk &&
    bytecodePresent &&
    blockers.length === 0 &&
    (estimatedGas == null || gasOk);

  return {
    ok,
    chainId: input.chainId,
    chainOk,
    signerAddress: input.signerAddress,
    balanceWei: input.balanceWei,
    balanceEth: Number(input.balanceWei) / 1e18,
    balanceOk,
    bytecodePresent,
    bytecodeBytes,
    bytecodeHash,
    estimatedGas,
    estimatedGasEth,
    gasOk: estimatedGas == null ? balanceOk : gasOk,
    stateSig,
    vault,
    bootyWei,
    deployDataPreview,
    blockers,
    warnings,
  };
}

export function formatEth(wei: bigint, digits = 6): string {
  const whole = wei / 10n ** 18n;
  const frac = wei % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").slice(0, digits);
  return `${whole.toString()}.${fracStr}`;
}

export function loadStoredBridgeDeploy(): StoredBridgeDeploy | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(BRIDGE_DEPLOY_LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredBridgeDeploy;
  } catch {
    return null;
  }
}

export function saveStoredBridgeDeploy(stored: StoredBridgeDeploy): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BRIDGE_DEPLOY_LS_KEY, JSON.stringify(stored));
}

export function buildDeployedArtifact(input: {
  deployer: string;
  bridgeAddress: string;
  deployTxHash: string;
  stateSig: Hex;
  vault: string;
  bootyWei: string;
  bytecodeHash: Hex;
  preflight: BridgeDeployPreflight;
}): BridgeDeployArtifact {
  return defaultBridgeDeployArtifact({
    updatedAt: new Date().toISOString(),
    status: "DEPLOYED",
    deployer: input.deployer,
    bridgeAddress: input.bridgeAddress,
    deployTxHash: input.deployTxHash,
    stateSig: input.stateSig,
    vault: input.vault,
    bootyWei: input.bootyWei,
    bytecodeHash: input.bytecodeHash,
    blockers: [],
    preflight: {
      balanceEth: input.preflight.balanceEth,
      estimatedGasEth: input.preflight.estimatedGasEth,
      bytecodeBytes: input.preflight.bytecodeBytes,
      blockers: [],
    },
  });
}

export function downloadBridgeDeployArtifact(artifact: BridgeDeployArtifact): void {
  const blob = new Blob([JSON.stringify(artifact, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bridge-deploy.json";
  a.click();
  URL.revokeObjectURL(url);
}

/** Poll eth_getTransactionReceipt until contract address appears or timeout. */
export async function waitForDeployReceipt(
  provider: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> },
  txHash: string,
  timeoutMs = 120_000,
): Promise<{ contractAddress: string | null; status: string | null }> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const receipt = (await provider.request({
      method: "eth_getTransactionReceipt",
      params: [txHash],
    })) as { contractAddress?: string; status?: string } | null;
    if (receipt) {
      return {
        contractAddress: receipt.contractAddress ?? null,
        status: receipt.status ?? null,
      };
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return { contractAddress: null, status: null };
}
