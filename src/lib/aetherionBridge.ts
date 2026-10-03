/**
 * Aetherion Bridge — Aetherion-native L1 lock / STARK-proof release.
 * Distinct from SphinxBootyBridge: Tetra attestation, per-lock vault routing, L2 hook.
 * Default dry-run; wallet-signed deploy only with real gas.
 */

import {
  concatHex,
  encodeDeployData,
  encodeFunctionData,
  getContractAddress,
  keccak256,
  padHex,
  toHex,
  type Hex,
} from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { CREATE2_FACTORY } from "./bootyInject";
import { STARK_BRIDGE_CLAIM_PATH } from "./zkStarknetClaim";
import { TETRA_POW_PATH } from "./tetraPow";
import { buildGlobalStandardsMetadata, type GlobalStandardsMetadata } from "./globalStandardsRegistry";

export const AETHERION_BRIDGE_BYTECODE_PATH =
  "build/contracts/contracts_AetherionBridge_sol_AetherionBridge.bin";
export const AETHERION_BRIDGE_BYTECODE_PUBLIC = "/treasure/aetherion-bridge.bytecode.bin";
export const AETHERION_DEPLOY_ARTIFACT_PATH = "/treasure/aetherion-bridge-deploy.json";
export const AETHERION_DEPLOY_LS_KEY = "aetherion:bridge-deploy";
export const ETHEREUM_MAINNET_CHAIN_ID = 1;

/** Distinct CREATE2 salt — not shared with SphinxBootyBridge genesis salt. */
export const AETHERION_CREATE2_SALT = padHex(
  keccak256(toHex(new TextEncoder().encode("aetherion-bridge-v1"))),
  { size: 32 },
);

export const MIN_AETHERION_DEPLOY_GAS_WEI = 6_000_000_000_000_000n; // 0.006 ETH

export const ETH_MAINNET = {
  chainId: ETHEREUM_MAINNET_CHAIN_ID,
  hexChainId: "0x1" as const,
  name: "Ethereum Mainnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://ethereum.publicnode.com"],
  blockExplorerUrls: ["https://etherscan.io"],
};

export const AETHERION_BRIDGE_ABI = [
  {
    type: "constructor",
    inputs: [
      { name: "_stateSig", type: "bytes32" },
      { name: "_tetraAttestationRoot", type: "bytes32" },
      { name: "_defaultVault", type: "address" },
      { name: "_maxReleaseWei", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "depositLock",
    stateMutability: "payable",
    inputs: [
      { name: "lockCommitment", type: "bytes32" },
      { name: "vaultRoute", type: "address" },
    ],
  },
  {
    type: "function",
    name: "claimStarkProof",
    stateMutability: "payable",
    inputs: [
      { name: "lockCommitment", type: "bytes32" },
      { name: "nonce", type: "uint256" },
      { name: "stateSig", type: "bytes32" },
      { name: "traceRoot", type: "bytes32" },
      { name: "tetraAttestation", type: "bytes32" },
    ],
    outputs: [{ name: "claimed", type: "bool" }],
  },
  {
    type: "function",
    name: "emitL2Hook",
    stateMutability: "nonpayable",
    inputs: [
      { name: "lockCommitment", type: "bytes32" },
      { name: "l2Recipient", type: "address" },
      { name: "amount", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "contractBalance",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "lockBalance",
    stateMutability: "view",
    inputs: [{ name: "lockCommitment", type: "bytes32" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "expectedStateSig",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "tetraAttestationRoot",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "defaultVault",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "maxReleaseWei",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export type AetherionDeployStep = "connect" | "preflight" | "deploy" | "verify";

export type AetherionBridgeDeployPreflight = {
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
  tetraAttestationRoot: Hex | null;
  defaultVault: string;
  maxReleaseWei: string;
  deployDataPreview: Hex | null;
  predictedCreate2: string | null;
  blockers: string[];
  warnings: string[];
};

export type AetherionBridgeDeployArtifact = {
  kind: "aetherion-bridge-deploy";
  version: "1.0.0";
  updatedAt: string;
  network: "ethereum-mainnet";
  chainId: number;
  status: "NOT_DEPLOYED" | "DEPLOYED" | "DESIGNED_ONLY" | "FAIL_CLOSED";
  deployer: string | null;
  bridgeAddress: string | null;
  deployTxHash: string | null;
  deployMode: "CREATE" | "CREATE2" | null;
  stateSig: string;
  tetraAttestationRoot: string;
  defaultVault: string;
  maxReleaseWei: string;
  predictedCreate2: string | null;
  bytecodeHash: string | null;
  honesty: string;
  blockers: string[];
  zkClaim: {
    pipelinePath: string;
    claimFunction: "claimStarkProof";
    note: string;
    submitDryRun: string;
    submitLive: string;
  };
  globalStandards?: GlobalStandardsMetadata;
  estimatedDeployGasWei?: string | null;
};

export type StoredAetherionDeploy = {
  bridgeAddress: string;
  deployTxHash: string;
  deployer: string;
  deployedAt: string;
  stateSig: string;
  tetraAttestationRoot: string;
  defaultVault: string;
  maxReleaseWei: string;
  bytecodeHash: string;
  artifact: AetherionBridgeDeployArtifact;
};

export function bootyWeiString(): string {
  return BigInt(Math.floor(CANONICAL_BOOTY_ETH * 1e18)).toString();
}

/** Bind Tetra-PoW tip hash → Caduceus attestation root for constructor. */
export function computeTetraAttestationRoot(tetraTipHash: Hex): Hex {
  const payload = `aetherion|tetra|caduceus|${tetraTipHash}`;
  return keccak256(toHex(new TextEncoder().encode(payload)));
}

/** Fallback when tetra artifact unavailable — zero root disables on-chain tetra gate. */
export const ZERO_ATTESTATION = `0x${"00".repeat(32)}` as Hex;

export function encodeAetherionConstructor(
  bytecode: Hex,
  stateSig: Hex,
  tetraAttestationRoot: Hex,
  defaultVault = TREASURE_VAULT,
  maxReleaseWei?: bigint,
): Hex {
  const wei = maxReleaseWei ?? BigInt(bootyWeiString());
  return encodeDeployData({
    abi: AETHERION_BRIDGE_ABI,
    bytecode,
    args: [stateSig, tetraAttestationRoot, defaultVault as `0x${string}`, wei],
  });
}

export function predictAetherionBridgeAddress(initCode: Hex): `0x${string}` {
  return getContractAddress({
    opcode: "CREATE2",
    from: CREATE2_FACTORY,
    salt: AETHERION_CREATE2_SALT,
    bytecode: initCode,
  });
}

export function encodeCreate2FactoryCall(initCode: Hex): Hex {
  return concatHex([AETHERION_CREATE2_SALT, initCode]);
}

export function encodeAetherionClaimCalldata(input: {
  lockCommitment: Hex;
  nonce: bigint;
  stateSig: Hex;
  traceRoot: Hex;
  tetraAttestation?: Hex;
}): Hex {
  return encodeFunctionData({
    abi: AETHERION_BRIDGE_ABI,
    functionName: "claimStarkProof",
    args: [
      input.lockCommitment,
      input.nonce,
      input.stateSig,
      input.traceRoot,
      input.tetraAttestation ?? ZERO_ATTESTATION,
    ],
  });
}

export function encodeDepositLockCalldata(lockCommitment: Hex, vaultRoute: `0x${string}`): Hex {
  return encodeFunctionData({
    abi: AETHERION_BRIDGE_ABI,
    functionName: "depositLock",
    args: [lockCommitment, vaultRoute],
  });
}

export function encodeL2HookCalldata(input: {
  lockCommitment: Hex;
  l2Recipient: `0x${string}`;
  amount: bigint;
}): Hex {
  return encodeFunctionData({
    abi: AETHERION_BRIDGE_ABI,
    functionName: "emitL2Hook",
    args: [input.lockCommitment, input.l2Recipient, input.amount],
  });
}

function asBytes32(hex: string): Hex {
  return (hex.startsWith("0x") ? hex : `0x${hex}`) as Hex;
}

export async function fetchStarkBridgeArtifact(): Promise<{
  stateSig: string;
  lock: { l2Dest: string; amountWei: string; commitment: string };
  vaa: { nonce: number };
  starkProof: { traceRoot: string };
}> {
  const res = await fetch(STARK_BRIDGE_CLAIM_PATH);
  if (!res.ok) throw new Error(`Stark bridge artifact missing (${STARK_BRIDGE_CLAIM_PATH})`);
  return res.json();
}

export async function fetchTetraTipHash(): Promise<Hex | null> {
  try {
    const res = await fetch(TETRA_POW_PATH);
    if (!res.ok) return null;
    const tetra = (await res.json()) as { tip?: { hash?: string } };
    return tetra.tip?.hash ? asBytes32(tetra.tip.hash) : null;
  } catch {
    return null;
  }
}

export async function fetchAetherionBytecode(): Promise<{ bytecode: Hex; bytes: number; hash: Hex }> {
  const paths = [AETHERION_BRIDGE_BYTECODE_PUBLIC, `/${AETHERION_BRIDGE_BYTECODE_PATH}`];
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
    "AetherionBridge bytecode missing — run: npx solc@0.8.20 --bin contracts/AetherionBridge.sol -o build/contracts",
  );
}

export function defaultAetherionDeployArtifact(
  partial: Partial<AetherionBridgeDeployArtifact> = {},
): AetherionBridgeDeployArtifact {
  return {
    kind: "aetherion-bridge-deploy",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    network: "ethereum-mainnet",
    chainId: ETHEREUM_MAINNET_CHAIN_ID,
    status: "DESIGNED_ONLY",
    deployer: null,
    bridgeAddress: null,
    deployTxHash: null,
    deployMode: null,
    stateSig: partial.stateSig ?? "",
    tetraAttestationRoot: partial.tetraAttestationRoot ?? ZERO_ATTESTATION,
    defaultVault: partial.defaultVault ?? TREASURE_VAULT,
    maxReleaseWei: partial.maxReleaseWei ?? bootyWeiString(),
    predictedCreate2: partial.predictedCreate2 ?? null,
    bytecodeHash: partial.bytecodeHash ?? null,
    honesty:
      "137 ETH is SKYNT proof-ledger only — does NOT auto-fund bridge. Operator must deposit real L1 ETH.",
    blockers: partial.blockers ?? [
      "Connect wallet and run preflight — deploy requires real L1 gas.",
    ],
    zkClaim: {
      pipelinePath: "/treasure/zk-claim-pipeline.json",
      claimFunction: "claimStarkProof",
      note: "Aetherion claimStarkProof adds tetraAttestation param; msg.value MUST be 0.",
      submitDryRun: "npm run zk:validate",
      submitLive: "ZK_CLAIM_LIVE=1 AETHERION_BRIDGE=1 npm run zk:submit",
    },
    globalStandards: buildGlobalStandardsMetadata({
      verifyingContract: partial.bridgeAddress ?? partial.predictedCreate2 ?? null,
    }),
    ...partial,
  };
}

export function formatEth(wei: bigint, digits = 6): string {
  const whole = wei / 10n ** 18n;
  const frac = wei % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").slice(0, digits);
  return `${whole.toString()}.${fracStr}`;
}

export async function runAetherionDeployPreflight(input: {
  signerAddress: string | null;
  balanceWei: bigint;
  chainId: number | null;
  estimateGas?: (deployData: Hex, from: string) => Promise<bigint | null>;
}): Promise<AetherionBridgeDeployPreflight> {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!input.signerAddress) blockers.push("Connect MetaMask or Rainbow wallet.");

  const chainOk = input.chainId === ETHEREUM_MAINNET_CHAIN_ID;
  if (input.chainId != null && !chainOk) {
    blockers.push(`Switch to Ethereum mainnet (chainId=1). Current: ${input.chainId ?? "?"}.`);
  }

  const balanceOk = input.balanceWei >= MIN_AETHERION_DEPLOY_GAS_WEI;
  if (input.signerAddress && !balanceOk) {
    blockers.push(
      `Signer has ${formatEth(input.balanceWei)} ETH — need ≥${formatEth(MIN_AETHERION_DEPLOY_GAS_WEI)} ETH for deploy gas.`,
    );
  }

  let bytecodePresent = false;
  let bytecodeBytes = 0;
  let bytecodeHash: Hex | null = null;
  let deployDataPreview: Hex | null = null;
  let stateSig: Hex | null = null;
  let tetraAttestationRoot: Hex | null = null;
  let defaultVault = TREASURE_VAULT;
  let maxReleaseWei = bootyWeiString();
  let predictedCreate2: string | null = null;

  try {
    const stark = await fetchStarkBridgeArtifact();
    stateSig = asBytes32(stark.stateSig);
    defaultVault = stark.lock.l2Dest;
    maxReleaseWei = stark.lock.amountWei;
    const tipHash = await fetchTetraTipHash();
    tetraAttestationRoot = tipHash ? computeTetraAttestationRoot(tipHash) : ZERO_ATTESTATION;
    if (!tipHash) {
      warnings.push("Tetra-PoW tip unavailable — tetraAttestationRoot set to zero (gate disabled).");
    }
    const { bytecode, bytes, hash } = await fetchAetherionBytecode();
    bytecodePresent = true;
    bytecodeBytes = bytes;
    bytecodeHash = hash;
    deployDataPreview = encodeAetherionConstructor(
      bytecode,
      stateSig,
      tetraAttestationRoot,
      defaultVault,
      BigInt(maxReleaseWei),
    );
    predictedCreate2 = predictAetherionBridgeAddress(deployDataPreview);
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
        gasOk = input.balanceWei >= (estimatedGas * 12n) / 10n;
        if (!gasOk && balanceOk) {
          warnings.push(`Estimated gas ~${estimatedGasEth.toFixed(6)} ETH exceeds balance with headroom.`);
        }
      }
    } catch (err) {
      warnings.push(`Gas estimate failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  warnings.push(
    `${CANONICAL_BOOTY_ETH} ETH proof-ledger does NOT fund deploy or bridge balance — real L1 ETH required.`,
  );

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
    tetraAttestationRoot,
    defaultVault,
    maxReleaseWei,
    deployDataPreview,
    predictedCreate2,
    blockers,
    warnings,
  };
}

export function loadStoredAetherionDeploy(): StoredAetherionDeploy | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AETHERION_DEPLOY_LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredAetherionDeploy;
  } catch {
    return null;
  }
}

export function saveStoredAetherionDeploy(stored: StoredAetherionDeploy): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(AETHERION_DEPLOY_LS_KEY, JSON.stringify(stored));
}

export function buildDeployedAetherionArtifact(input: {
  deployer: string;
  bridgeAddress: string;
  deployTxHash: string;
  deployMode: "CREATE" | "CREATE2";
  stateSig: Hex;
  tetraAttestationRoot: Hex;
  defaultVault: string;
  maxReleaseWei: string;
  predictedCreate2: string | null;
  bytecodeHash: Hex;
  preflight: AetherionBridgeDeployPreflight;
}): AetherionBridgeDeployArtifact {
  return defaultAetherionDeployArtifact({
    updatedAt: new Date().toISOString(),
    status: "DEPLOYED",
    deployer: input.deployer,
    bridgeAddress: input.bridgeAddress,
    deployTxHash: input.deployTxHash,
    deployMode: input.deployMode,
    stateSig: input.stateSig,
    tetraAttestationRoot: input.tetraAttestationRoot,
    defaultVault: input.defaultVault,
    maxReleaseWei: input.maxReleaseWei,
    predictedCreate2: input.predictedCreate2,
    bytecodeHash: input.bytecodeHash,
    blockers: [],
  });
}

export function downloadAetherionDeployArtifact(artifact: AetherionBridgeDeployArtifact): void {
  const blob = new Blob([JSON.stringify(artifact, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "aetherion-bridge-deploy.json";
  a.click();
  URL.revokeObjectURL(url);
}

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
      return { contractAddress: receipt.contractAddress ?? null, status: receipt.status ?? null };
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return { contractAddress: null, status: null };
}
