/**
 * Mainnet physics claim — verifiable on-chain attestation of ER=EPR wormhole experiment evidence.
 *
 * This records experiment evidence on Ethereum L1 as a self-tx calldata anchor.
 * It does NOT prove ER=EPR in nature, wormhole existence, or peer-reviewed physics.
 * FAIL_CLOSED without operator L1 gas + signing key.
 */

import {
  keccak256,
  padHex,
  stringToHex,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  erEprExperimentReport,
  type ErEprP2pEvidence,
} from "./erEprP2pExperiment";
import { UNITY_FIELD_EQUATION } from "./unityField";
import { SOLANA_DERIVED_EVM } from "../liveMainnetLedger";
import { ETHEREUM_RPC_DEFAULT, ZKSYNC_RPC_DEFAULT } from "../mainnetRpc";
import { TREASURE_VAULT } from "../pirateTreasureFunding";

export const PHYSICS_CLAIM_KIND = "physics-claim-attestation";
export const PHYSICS_CLAIM_VERSION = "1.0.0";
export const PHYSICS_CLAIM_PREFIX = "aetherion-physics-claim-v1";
export const PHYSICS_CLAIM_PATH = "/treasure/mainnet-physics-claim.json";
export const PHYSICS_CLAIM_DISCLAIMER =
  "Formal lab attestation — not peer-reviewed physics proof";
export const PHYSICS_CLAIM_TYPE = "ER_EPR_WORMHOLE_EXPERIMENT" as const;
export const PHYSICS_CLAIM_GAS_LIMIT = 21_000n;
export const PHYSICS_CLAIM_ZKSYNC_GAS_LIMIT = 100_000n;
export const PHYSICS_CLAIM_MIN_GAS_WEI = 1n;

/** New vault EOA — may hold TREASURE_BRIDGE_PRIVATE_KEY in operator .env. */
export const NEW_TREASURE_VAULT = "0xCbc2f2Eb5A6f0565D5D0600C0D8f2143FBEC103d" as const;

export type PhysicsClaimAttestation = {
  kind: typeof PHYSICS_CLAIM_KIND;
  version: typeof PHYSICS_CLAIM_VERSION;
  claimType: typeof PHYSICS_CLAIM_TYPE;
  experimentEvidenceHash: Hex;
  wormholeLedgerRoot: string;
  unityAnchor: {
    cIsUnity: boolean;
    xIsUnity: boolean;
    unityHolds: boolean;
    equation: string;
  };
  attestationRoot: Hex;
  timestamp: string;
  founderAttestation: {
    operatorAddress: string;
    label: "founder-attestation";
  };
  disclaimer: typeof PHYSICS_CLAIM_DISCLAIMER;
  evidence: {
    seed: string;
    solved: boolean;
    attestationRoot: string;
    payloadHash: string;
    roundTripMessageHash: string;
  };
  honesty: {
    isAttestationNotPhysicsProof: true;
    doesNotProveErEpr: true;
    doesNotProveWormholes: true;
    note: string;
  };
};

export type PhysicsClaimSignature = {
  message: string;
  messageHash: Hex;
  signature: Hex;
  signer: Hex;
};

export type PhysicsClaimBroadcastStatus =
  | "DRY_RUN"
  | "READY_TO_BROADCAST"
  | "BROADCAST"
  | "FAIL_CLOSED";

export type PhysicsClaimNetwork = "ethereum-mainnet" | "zksync-era";

export type PhysicsClaimBroadcast = {
  network: PhysicsClaimNetwork;
  chainId: 1 | 324;
  mode: "dry-run" | "live";
  status: PhysicsClaimBroadcastStatus;
  attestationRoot: Hex;
  calldata: Hex;
  to: Hex;
  valueWei: "0";
  txHash?: Hex;
  signedTx?: Hex;
  broadcastAt?: string;
  blockers: string[];
  operator: {
    address: Hex;
    l1Wei: string;
    zkWei?: string;
    funded: boolean;
  };
  signature: Hex | null;
};

export type PhysicsClaimArtifact = {
  attestation: PhysicsClaimAttestation;
  signature: PhysicsClaimSignature | null;
  broadcast: PhysicsClaimBroadcast;
  honestSummary: string;
  updatedAt: string;
};

export type PhysicsClaimBroadcastDeps = {
  rpcUrl?: string;
  live?: boolean;
  privateKey?: `0x${string}` | null;
  operatorAddress?: Hex;
  getBalance?: (address: Hex) => Promise<bigint>;
  getTransactionCount?: (address: Hex) => Promise<number>;
  getGasPrice?: () => Promise<bigint>;
  signMessage?: (params: { message: string; privateKey: `0x${string}` }) => Promise<Hex>;
  signTransaction?: (params: {
    privateKey: `0x${string}`;
    to: Hex;
    data: Hex;
    gas: bigint;
    gasPrice: bigint;
    nonce: number;
    chainId: number;
  }) => Promise<Hex>;
  sendRawTransaction?: (signedTx: Hex) => Promise<Hex>;
  /** When set, evaluate/broadcast against zkSync Era instead of L1. */
  network?: PhysicsClaimNetwork;
  getZkBalance?: (address: Hex) => Promise<bigint>;
  getZkGasPrice?: () => Promise<bigint>;
  getZkTransactionCount?: (address: Hex) => Promise<number>;
};

/** Deterministic hash of ER=EPR P2P experiment evidence receipt. */
export function buildExperimentEvidenceHash(evidence: ErEprP2pEvidence): Hex {
  const payload = [
    PHYSICS_CLAIM_PREFIX,
    evidence.kind,
    evidence.version,
    evidence.seed,
    evidence.sharedLedgerRoot,
    evidence.attestationRoot,
    evidence.payloadHash,
    evidence.roundTripMessageHash,
    String(evidence.solved),
  ].join("|");
  return keccak256(stringToHex(payload));
}

/** Bind attestation fields into a single L1-postable root. */
export function buildPhysicsClaimAttestationRoot(input: {
  claimType: typeof PHYSICS_CLAIM_TYPE;
  experimentEvidenceHash: Hex;
  wormholeLedgerRoot: string;
  unityAnchor: PhysicsClaimAttestation["unityAnchor"];
  timestamp: string;
  founderAddress: string;
}): Hex {
  const payload = [
    PHYSICS_CLAIM_PREFIX,
    input.claimType,
    input.experimentEvidenceHash,
    input.wormholeLedgerRoot,
    String(input.unityAnchor.unityHolds),
    String(input.unityAnchor.cIsUnity),
    String(input.unityAnchor.xIsUnity),
    input.timestamp,
    input.founderAddress.toLowerCase(),
    PHYSICS_CLAIM_DISCLAIMER,
  ].join("|");
  return keccak256(stringToHex(payload));
}

/** EIP-191 personal-sign message for founder attestation. */
export function physicsClaimSignMessage(attestationRoot: Hex): string {
  return [
    "Aetherion Physics Claim Attestation",
    `claimType: ${PHYSICS_CLAIM_TYPE}`,
    `attestationRoot: ${attestationRoot}`,
    `disclaimer: ${PHYSICS_CLAIM_DISCLAIMER}`,
    "This attestation records lab experiment evidence on-chain.",
    "It does NOT prove ER=EPR, wormholes, or peer-reviewed physics.",
  ].join("\n");
}

/** Build PhysicsClaimAttestation from ER=EPR P2P experiment evidence. */
export function buildPhysicsClaimAttestation(params?: {
  seed?: string;
  operatorAddress?: string;
  timestamp?: string;
  evidence?: ErEprP2pEvidence;
}): PhysicsClaimAttestation {
  const evidence = params?.evidence ?? erEprExperimentReport(params?.seed ?? "caduceus-er-epr-p2p");
  const timestamp = params?.timestamp ?? new Date().toISOString();
  const founderAddress = (params?.operatorAddress ?? SOLANA_DERIVED_EVM).toLowerCase();
  const experimentEvidenceHash = buildExperimentEvidenceHash(evidence);
  const unityAnchor = {
    cIsUnity: evidence.unityAnchor.cIsUnity,
    xIsUnity: evidence.unityAnchor.xIsUnity,
    unityHolds: evidence.unityAnchor.unityHolds,
    equation: UNITY_FIELD_EQUATION,
  };
  const attestationRoot = buildPhysicsClaimAttestationRoot({
    claimType: PHYSICS_CLAIM_TYPE,
    experimentEvidenceHash,
    wormholeLedgerRoot: evidence.sharedLedgerRoot,
    unityAnchor,
    timestamp,
    founderAddress,
  });

  return {
    kind: PHYSICS_CLAIM_KIND,
    version: PHYSICS_CLAIM_VERSION,
    claimType: PHYSICS_CLAIM_TYPE,
    experimentEvidenceHash,
    wormholeLedgerRoot: evidence.sharedLedgerRoot,
    unityAnchor,
    attestationRoot,
    timestamp,
    founderAttestation: {
      operatorAddress: founderAddress,
      label: "founder-attestation",
    },
    disclaimer: PHYSICS_CLAIM_DISCLAIMER,
    evidence: {
      seed: evidence.seed,
      solved: evidence.solved,
      attestationRoot: evidence.attestationRoot,
      payloadHash: evidence.payloadHash,
      roundTripMessageHash: evidence.roundTripMessageHash,
    },
    honesty: {
      isAttestationNotPhysicsProof: true,
      doesNotProveErEpr: true,
      doesNotProveWormholes: true,
      note: "On-chain attestation of formal lab evidence only — not a physics proof.",
    },
  };
}

/** Self-tx calldata: tag + attestation root (32 bytes each). */
export function encodePhysicsClaimCalldata(attestationRoot: Hex): Hex {
  const tag = padHex(stringToHex("AETHERION_PHYSICS_CLAIM_V1"), { size: 32 });
  const root = padHex(attestationRoot, { size: 32 });
  return `${tag}${root.slice(2)}` as Hex;
}

export async function signPhysicsClaim(
  attestation: PhysicsClaimAttestation,
  privateKey: `0x${string}`,
  signMessageImpl?: PhysicsClaimBroadcastDeps["signMessage"],
): Promise<PhysicsClaimSignature> {
  const message = physicsClaimSignMessage(attestation.attestationRoot);
  const account = privateKeyToAccount(privateKey);
  const sign =
    signMessageImpl ??
    (async (p: { message: string; privateKey: `0x${string}` }) => {
      const { privateKeyToAccount: pkToAccount } = await import("viem/accounts");
      const acct = pkToAccount(p.privateKey);
      const { signMessage } = await import("viem/accounts");
      return signMessage({ privateKey: p.privateKey, message: p.message });
    });
  const signature = await sign({ message, privateKey });
  return {
    message,
    messageHash: keccak256(stringToHex(message)),
    signature,
    signer: account.address,
  };
}

function resolveOperatorAddress(
  attestation: PhysicsClaimAttestation,
  override?: Hex,
): Hex {
  return (override ?? attestation.founderAttestation.operatorAddress) as Hex;
}

/** Evaluate broadcast readiness — FAIL_CLOSED without key or gas. */
export function evaluatePhysicsClaimBroadcast(input: {
  attestation: PhysicsClaimAttestation;
  live: boolean;
  operatorAddress: Hex;
  operatorWei: bigint;
  minGasWei?: bigint;
  signerPresent: boolean;
  signature?: Hex | null;
  network?: PhysicsClaimNetwork;
  gasLimit?: bigint;
}): PhysicsClaimBroadcast {
  const network = input.network ?? "ethereum-mainnet";
  const chainId = network === "zksync-era" ? 324 : 1;
  const gasLimit = input.gasLimit ?? (network === "zksync-era" ? PHYSICS_CLAIM_ZKSYNC_GAS_LIMIT : PHYSICS_CLAIM_GAS_LIMIT);
  const minGas = input.minGasWei ?? PHYSICS_CLAIM_MIN_GAS_WEI;
  const calldata = encodePhysicsClaimCalldata(input.attestation.attestationRoot);
  const funded = input.operatorWei >= minGas;
  const blockers: string[] = [];
  const chainLabel = network === "zksync-era" ? "zkSync" : "L1";

  if (!input.signerPresent) {
    blockers.push("No signing key — set TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json.");
  }
  if (!funded) {
    blockers.push(
      `Operator ${input.operatorAddress} has insufficient ${chainLabel} ETH (${input.operatorWei} wei) — need ≥${minGas} wei for gas (do not invent balances).`,
    );
  }
  if (!input.attestation.evidence.solved) {
    blockers.push("Experiment evidence not solved — complete ER=EPR P2P checklist before attestation.");
  }

  let status: PhysicsClaimBroadcastStatus = "DRY_RUN";
  if (input.live) {
    if (blockers.length === 0) {
      status = "READY_TO_BROADCAST";
    } else {
      status = "FAIL_CLOSED";
    }
  }

  return {
    network,
    chainId,
    mode: input.live ? "live" : "dry-run",
    status,
    attestationRoot: input.attestation.attestationRoot,
    calldata,
    to: input.operatorAddress,
    valueWei: "0",
    blockers,
    operator: {
      address: input.operatorAddress,
      l1Wei: network === "ethereum-mainnet" ? input.operatorWei.toString() : "0",
      zkWei: network === "zksync-era" ? input.operatorWei.toString() : undefined,
      funded,
    },
    signature: input.signature ?? null,
  };
}

/** Mainnet broadcast — self-tx with attestation root in calldata. FAIL_CLOSED without gas/key. */
export async function broadcastPhysicsClaimMainnet(
  attestation: PhysicsClaimAttestation,
  deps: PhysicsClaimBroadcastDeps = {},
): Promise<PhysicsClaimArtifact> {
  const live = deps.live ?? isPhysicsClaimLive();
  const network = deps.network ?? "ethereum-mainnet";
  const operatorAddress = resolveOperatorAddress(attestation, deps.operatorAddress);
  const privateKey = deps.privateKey ?? null;
  const signerPresent = Boolean(privateKey);
  const gasLimit = network === "zksync-era" ? PHYSICS_CLAIM_ZKSYNC_GAS_LIMIT : PHYSICS_CLAIM_GAS_LIMIT;

  let operatorWei = 0n;
  let minGasWei = PHYSICS_CLAIM_MIN_GAS_WEI;

  if (network === "zksync-era") {
    if (deps.getZkBalance) {
      operatorWei = await deps.getZkBalance(operatorAddress);
    } else if (typeof fetch !== "undefined") {
      try {
        const { createPublicClient, http } = await import("viem");
        const { mainnet } = await import("viem/chains");
        const zksync = {
          ...mainnet,
          id: 324,
          name: "zkSync Era",
          rpcUrls: { default: { http: [deps.rpcUrl ?? ZKSYNC_RPC_DEFAULT] } },
        };
        const client = createPublicClient({
          chain: zksync,
          transport: http(deps.rpcUrl ?? ZKSYNC_RPC_DEFAULT),
        });
        operatorWei = await client.getBalance({ address: operatorAddress });
      } catch {
        operatorWei = 0n;
      }
    }
    if (deps.getZkGasPrice) {
      minGasWei = gasLimit * (await deps.getZkGasPrice());
    } else if (typeof fetch !== "undefined") {
      try {
        const { createPublicClient, http } = await import("viem");
        const { mainnet } = await import("viem/chains");
        const zksync = {
          ...mainnet,
          id: 324,
          name: "zkSync Era",
          rpcUrls: { default: { http: [deps.rpcUrl ?? ZKSYNC_RPC_DEFAULT] } },
        };
        const client = createPublicClient({
          chain: zksync,
          transport: http(deps.rpcUrl ?? ZKSYNC_RPC_DEFAULT),
        });
        minGasWei = gasLimit * (await client.getGasPrice());
      } catch {
        /* keep default minGasWei */
      }
    }
  } else {
    if (deps.getBalance) {
      operatorWei = await deps.getBalance(operatorAddress);
    } else if (typeof fetch !== "undefined") {
      try {
        const { createPublicClient, http } = await import("viem");
        const { mainnet } = await import("viem/chains");
        const client = createPublicClient({
          chain: mainnet,
          transport: http(deps.rpcUrl ?? ETHEREUM_RPC_DEFAULT),
        });
        operatorWei = await client.getBalance({ address: operatorAddress });
      } catch {
        operatorWei = 0n;
      }
    }
    if (deps.getGasPrice) {
      minGasWei = gasLimit * (await deps.getGasPrice());
    } else if (typeof fetch !== "undefined") {
      try {
        const { createPublicClient, http } = await import("viem");
        const { mainnet } = await import("viem/chains");
        const client = createPublicClient({
          chain: mainnet,
          transport: http(deps.rpcUrl ?? ETHEREUM_RPC_DEFAULT),
        });
        minGasWei = gasLimit * (await client.getGasPrice());
      } catch {
        /* keep default minGasWei */
      }
    }
  }

  let signature: PhysicsClaimSignature | null = null;
  if (privateKey) {
    signature = await signPhysicsClaim(attestation, privateKey, deps.signMessage);
  }

  const broadcast = evaluatePhysicsClaimBroadcast({
    attestation,
    live,
    operatorAddress,
    operatorWei,
    minGasWei,
    signerPresent,
    signature: signature?.signature ?? null,
    network,
    gasLimit,
  });

  if (live && broadcast.status === "READY_TO_BROADCAST" && privateKey) {
    try {
      const chainId = network === "zksync-era" ? 324 : 1;
      const rpc = deps.rpcUrl ?? (network === "zksync-era" ? ZKSYNC_RPC_DEFAULT : ETHEREUM_RPC_DEFAULT);

      const gasPrice = network === "zksync-era"
        ? deps.getZkGasPrice
          ? await deps.getZkGasPrice()
          : await (async () => {
              const { createPublicClient, http } = await import("viem");
              const { mainnet } = await import("viem/chains");
              const zksync = {
                ...mainnet,
                id: 324,
                name: "zkSync Era",
                rpcUrls: { default: { http: [rpc] } },
              };
              const client = createPublicClient({ chain: zksync, transport: http(rpc) });
              return client.getGasPrice();
            })()
        : deps.getGasPrice
          ? await deps.getGasPrice()
          : await (async () => {
              const { createPublicClient, http } = await import("viem");
              const { mainnet } = await import("viem/chains");
              const client = createPublicClient({ chain: mainnet, transport: http(rpc) });
              return client.getGasPrice();
            })();

      const nonce = network === "zksync-era"
        ? deps.getZkTransactionCount
          ? await deps.getZkTransactionCount(operatorAddress)
          : await (async () => {
              const { createPublicClient, http } = await import("viem");
              const { mainnet } = await import("viem/chains");
              const zksync = {
                ...mainnet,
                id: 324,
                name: "zkSync Era",
                rpcUrls: { default: { http: [rpc] } },
              };
              const client = createPublicClient({ chain: zksync, transport: http(rpc) });
              return client.getTransactionCount({ address: operatorAddress });
            })()
        : deps.getTransactionCount
          ? await deps.getTransactionCount(operatorAddress)
          : await (async () => {
              const { createPublicClient, http } = await import("viem");
              const { mainnet } = await import("viem/chains");
              const client = createPublicClient({ chain: mainnet, transport: http(rpc) });
              return client.getTransactionCount({ address: operatorAddress });
            })();

      const signTx =
        deps.signTransaction ??
        (async (p) => {
          const { createWalletClient, http } = await import("viem");
          const { mainnet } = await import("viem/chains");
          const chain =
            p.chainId === 324
              ? { ...mainnet, id: 324, name: "zkSync Era", rpcUrls: { default: { http: [rpc] } } }
              : mainnet;
          const account = privateKeyToAccount(p.privateKey);
          const wallet = createWalletClient({
            account,
            chain,
            transport: http(rpc),
          });
          return wallet.signTransaction({
            to: p.to,
            data: p.data,
            gas: p.gas,
            gasPrice: p.gasPrice,
            nonce: p.nonce,
            chainId: p.chainId,
          });
        });

      const signedTx = await signTx({
        privateKey,
        to: operatorAddress,
        data: broadcast.calldata,
        gas: gasLimit,
        gasPrice,
        nonce,
        chainId,
      });
      broadcast.signedTx = signedTx;

      const send =
        deps.sendRawTransaction ??
        (async (raw: Hex) => {
          const { createPublicClient, http } = await import("viem");
          const { mainnet } = await import("viem/chains");
          const chain =
            network === "zksync-era"
              ? { ...mainnet, id: 324, name: "zkSync Era", rpcUrls: { default: { http: [rpc] } } }
              : mainnet;
          const client = createPublicClient({ chain, transport: http(rpc) });
          return client.sendRawTransaction({ serializedTransaction: raw });
        });

      const txHash = await send(signedTx);
      broadcast.status = "BROADCAST";
      broadcast.txHash = txHash;
      broadcast.broadcastAt = new Date().toISOString();
      broadcast.blockers = [];
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      broadcast.status = "FAIL_CLOSED";
      broadcast.blockers.push(`Broadcast failed: ${msg.slice(0, 240)}`);
    }
  } else if (live && broadcast.status === "FAIL_CLOSED" && privateKey && broadcast.signedTx == null) {
    try {
      const chainId = network === "zksync-era" ? 324 : 1;
      const gasPrice =
        network === "zksync-era"
          ? deps.getZkGasPrice
            ? await deps.getZkGasPrice()
            : 45_250_000n
          : deps.getGasPrice
            ? await deps.getGasPrice()
            : 1_000_000_000n;
      const nonce =
        network === "zksync-era"
          ? deps.getZkTransactionCount
            ? await deps.getZkTransactionCount(operatorAddress)
            : 0
          : deps.getTransactionCount
            ? await deps.getTransactionCount(operatorAddress)
            : 0;
      const signTx = deps.signTransaction;
      if (signTx) {
        broadcast.signedTx = await signTx({
          privateKey,
          to: operatorAddress,
          data: broadcast.calldata,
          gas: gasLimit,
          gasPrice,
          nonce,
          chainId,
        });
      }
    } catch {
      /* optional signed tx for manual broadcast */
    }
  }

  const honestSummary = buildPhysicsClaimHonestSummary(attestation, broadcast);

  return {
    attestation,
    signature,
    broadcast,
    honestSummary,
    updatedAt: new Date().toISOString(),
  };
}

export function buildPhysicsClaimHonestSummary(
  attestation: PhysicsClaimAttestation,
  broadcast: PhysicsClaimBroadcast,
): string {
  const netLabel = broadcast.network === "zksync-era" ? "zkSync Era" : "L1";
  if (broadcast.status === "BROADCAST" && broadcast.txHash) {
    return `Attestation broadcast on ${netLabel} (${broadcast.txHash.slice(0, 18)}…) — experiment evidence anchored. NOT physics proof.`;
  }
  if (broadcast.status === "READY_TO_BROADCAST") {
    return `Attestation ready to broadcast on ${netLabel} — operator funded. Still NOT physics proof.`;
  }
  if (broadcast.status === "FAIL_CLOSED") {
    return `FAIL_CLOSED — ${broadcast.blockers[0] ?? "operator unfunded"}. Attestation JSON built; no fake mainnet tx.`;
  }
  return `Dry-run attestation for ${attestation.claimType} — ${attestation.disclaimer}`;
}

export function physicsClaimTraceLines(artifact: PhysicsClaimArtifact): string[] {
  const { attestation, broadcast, signature } = artifact;
  return [
    "MAINNET PHYSICS CLAIM — attestation / evidence ledger (NOT physics proof)",
    "═".repeat(72),
    artifact.honestSummary,
    "",
    "── Attestation payload ──",
    `claimType · ${attestation.claimType}`,
    `experiment evidence hash · ${attestation.experimentEvidenceHash.slice(0, 22)}…`,
    `wormhole ledger root · ${attestation.wormholeLedgerRoot.slice(0, 22)}…`,
    `unity anchor C=1=x · ${attestation.unityAnchor.unityHolds ? "yes" : "no"}`,
    `attestation root · ${attestation.attestationRoot.slice(0, 22)}…`,
    `timestamp · ${attestation.timestamp}`,
    `founder · ${attestation.founderAttestation.operatorAddress}`,
    "",
    "── Broadcast ──",
    `mode · ${broadcast.mode}`,
    `network · ${broadcast.network} (${broadcast.chainId})`,
    `status · ${broadcast.status}`,
    `operator L1 · ${broadcast.operator.l1Wei} wei · funded=${broadcast.operator.funded}`,
    broadcast.operator.zkWei != null ? `operator zk · ${broadcast.operator.zkWei} wei` : "",
    broadcast.txHash ? `tx hash · ${broadcast.txHash}` : "",
    broadcast.signedTx ? `signed tx · ${broadcast.signedTx.slice(0, 22)}…` : "",
    signature ? `signature · ${signature.signature.slice(0, 22)}…` : "signature · (none)",
    "",
    "── Blockers ──",
    ...(broadcast.blockers.length ? broadcast.blockers.map((b) => `  ⊘ ${b}`) : ["  (none)"]),
    "",
    "── Disclaimer ──",
    `  · ${attestation.disclaimer}`,
    "  · On-chain attestation ≠ ER=EPR proof ≠ wormhole engineering proof",
    "  · Formal lab evidence ledger only",
  ].filter(Boolean);
}

export function isPhysicsClaimLive(
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): boolean {
  return env.PHYSICS_CLAIM_LIVE === "1" || env.PHYSICS_CLAIM_LIVE === "true";
}

export function serializePhysicsClaimArtifact(artifact: PhysicsClaimArtifact): string {
  return `${JSON.stringify(artifact, null, 2)}\n`;
}
