/**
 * Dust experiment checklist — local ER=EPR lab → balance scan → attestation → broadcast or FAIL_CLOSED.
 * Never fakes broadcast success. Never claims physics proof.
 */

import { createPublicClient, http, type Hex } from "viem";
import { mainnet } from "viem/chains";
import { erEprExperimentReport, type ErEprP2pEvidence } from "./erEprP2pExperiment";
import {
  buildPhysicsClaimAttestation,
  broadcastPhysicsClaimMainnet,
  isPhysicsClaimLive,
  NEW_TREASURE_VAULT,
  PHYSICS_CLAIM_GAS_LIMIT,
  PHYSICS_CLAIM_PATH,
  PHYSICS_CLAIM_ZKSYNC_GAS_LIMIT,
  type PhysicsClaimArtifact,
  type PhysicsClaimBroadcast,
} from "./mainnetPhysicsClaim";
import { resolveBridgeKey, SKYNT_PORTFOLIO_EVM } from "../bridgeKeyResolver";
import { SOLANA_DERIVED_EVM } from "../liveMainnetLedger";
import { ethereumRpc, zksyncRpc } from "../mainnetRpc";
import { TREASURE_VAULT } from "../pirateTreasureFunding";

export const DUST_EXPERIMENT_REPORT_PATH = "/treasure/dust-experiment-report.json";
export const DUST_EXPERIMENT_KIND = "dust-experiment-report";
export const DUST_EXPERIMENT_VERSION = "1.0.0";

export type DustWalletBalance = {
  id: string;
  address: Hex;
  l1Wei: string;
  zkWei: string;
  l1FundedForSelfTx: boolean;
  zkFundedForSelfTx: boolean;
  keyed: boolean;
};

export type DustMinGas = {
  l1GasPriceWei: string;
  l1MinSelfTxWei: string;
  zkGasPriceWei: string;
  zkMinSelfTxWei: string;
};

export type DustExperimentReport = {
  kind: typeof DUST_EXPERIMENT_KIND;
  version: typeof DUST_EXPERIMENT_VERSION;
  updatedAt: string;
  mode: "dry-run" | "live";
  seed: string;
  balances: DustWalletBalance[];
  minGas: DustMinGas;
  totalRecoverableWei: string;
  localExperiment: {
    solved: boolean;
    evidencePath: string;
    attestationRoot: string;
  };
  attestationPath: string;
  broadcast: {
    l1: PhysicsClaimBroadcast;
    zksync: PhysicsClaimBroadcast | null;
    chosenNetwork: "ethereum-mainnet" | "zksync-era" | null;
    txHash: Hex | null;
  };
  signer: {
    address: Hex | null;
    source: string | null;
    matchesLegacyVault: boolean;
    matchesNewVault: boolean;
  };
  verdict: "DRY_RUN" | "BROADCAST_L1" | "BROADCAST_ZKSYNC" | "FAIL_CLOSED";
  blockers: string[];
  honestSummary: string;
};

const DUST_WALLET_DEFS = [
  { id: "operator", address: SOLANA_DERIVED_EVM as Hex },
  { id: "legacy_vault", address: TREASURE_VAULT as Hex },
  { id: "new_vault", address: NEW_TREASURE_VAULT as Hex },
  { id: "skynt", address: SKYNT_PORTFOLIO_EVM as Hex },
] as const;

const zksyncChain = (rpc: string) => ({
  ...mainnet,
  id: 324 as const,
  name: "zkSync Era",
  rpcUrls: { default: { http: [rpc] } },
});

export async function scanDustBalances(deps?: {
  ethRpc?: string;
  zkRpc?: string;
  keyedAddress?: Hex | null;
}): Promise<{ balances: DustWalletBalance[]; minGas: DustMinGas }> {
  const ethRpc = deps?.ethRpc ?? ethereumRpc();
  const zkRpcUrl = deps?.zkRpc ?? zksyncRpc();
  const ethClient = createPublicClient({ chain: mainnet, transport: http(ethRpc) });
  const zkClient = createPublicClient({ chain: zksyncChain(zkRpcUrl), transport: http(zkRpcUrl) });

  const [l1GasPrice, zkGasPrice] = await Promise.all([
    ethClient.getGasPrice(),
    zkClient.getGasPrice(),
  ]);

  const l1MinSelfTxWei = PHYSICS_CLAIM_GAS_LIMIT * l1GasPrice;
  const zkMinSelfTxWei = PHYSICS_CLAIM_ZKSYNC_GAS_LIMIT * zkGasPrice;

  const keyed = deps?.keyedAddress?.toLowerCase() ?? null;

  const balances: DustWalletBalance[] = await Promise.all(
    DUST_WALLET_DEFS.map(async (w) => {
      const [l1, zk] = await Promise.all([
        ethClient.getBalance({ address: w.address }),
        zkClient.getBalance({ address: w.address }),
      ]);
      return {
        id: w.id,
        address: w.address,
        l1Wei: l1.toString(),
        zkWei: zk.toString(),
        l1FundedForSelfTx: l1 >= l1MinSelfTxWei,
        zkFundedForSelfTx: zk >= zkMinSelfTxWei,
        keyed: keyed != null && w.address.toLowerCase() === keyed,
      };
    }),
  );

  return {
    balances,
    minGas: {
      l1GasPriceWei: l1GasPrice.toString(),
      l1MinSelfTxWei: l1MinSelfTxWei.toString(),
      zkGasPriceWei: zkGasPrice.toString(),
      zkMinSelfTxWei: zkMinSelfTxWei.toString(),
    },
  };
}

function sumRecoverableWei(balances: DustWalletBalance[]): bigint {
  return balances.reduce((acc, b) => acc + BigInt(b.l1Wei) + BigInt(b.zkWei), 0n);
}

/** Full checklist: experiment → balances → attestation → L1 then zkSync broadcast attempt. */
export async function runDustExperimentChecklist(params?: {
  seed?: string;
  live?: boolean;
  ethRpc?: string;
  zkRpc?: string;
  privateKey?: `0x${string}` | null;
  operatorAddress?: Hex;
}): Promise<{
  report: DustExperimentReport;
  evidence: ErEprP2pEvidence;
  l1Artifact: PhysicsClaimArtifact;
  zkArtifact: PhysicsClaimArtifact | null;
}> {
  const seed = params?.seed ?? process.env.SEED ?? "caduceus-er-epr-p2p";
  const live = params?.live ?? isPhysicsClaimLive();
  const ethRpc = params?.ethRpc ?? ethereumRpc();
  const zkRpcUrl = params?.zkRpc ?? zksyncRpc();

  let privateKey = params?.privateKey ?? null;
  let operatorAddress = (params?.operatorAddress ?? SOLANA_DERIVED_EVM) as Hex;
  let signerSource: string | null = null;
  let matchesLegacyVault = false;
  let matchesNewVault = false;

  if (!privateKey) {
    try {
      const key = resolveBridgeKey();
      if (key) {
        privateKey = key.privateKey;
        operatorAddress = key.address;
        signerSource = key.source;
        matchesLegacyVault = key.matchesTreasureVault;
        matchesNewVault = operatorAddress.toLowerCase() === NEW_TREASURE_VAULT.toLowerCase();
      }
    } catch {
      privateKey = null;
    }
  }

  const evidence = erEprExperimentReport(seed);
  const attestation = buildPhysicsClaimAttestation({ seed, evidence, operatorAddress });

  const { balances, minGas } = await scanDustBalances({
    ethRpc,
    zkRpc: zkRpcUrl,
    keyedAddress: privateKey ? operatorAddress : null,
  });

  const ethClient = createPublicClient({ chain: mainnet, transport: http(ethRpc) });
  const zkClient = createPublicClient({ chain: zksyncChain(zkRpcUrl), transport: http(zkRpcUrl) });

  const operatorL1Wei = await ethClient.getBalance({ address: operatorAddress });
  const operatorZkWei = await zkClient.getBalance({ address: operatorAddress });
  const l1GasPrice = await ethClient.getGasPrice();
  const zkGasPrice = await zkClient.getGasPrice();

  const l1Artifact = await broadcastPhysicsClaimMainnet(attestation, {
    live,
    rpcUrl: ethRpc,
    privateKey,
    operatorAddress,
    network: "ethereum-mainnet",
    getBalance: async () => operatorL1Wei,
    getGasPrice: async () => l1GasPrice,
    getTransactionCount: async (addr) => ethClient.getTransactionCount({ address: addr }),
  });

  let zkArtifact: PhysicsClaimArtifact | null = null;
  let chosenNetwork: "ethereum-mainnet" | "zksync-era" | null = null;
  let txHash: Hex | null = null;
  const blockers: string[] = [...l1Artifact.broadcast.blockers];

  if (live && l1Artifact.broadcast.status === "BROADCAST") {
    chosenNetwork = "ethereum-mainnet";
    txHash = l1Artifact.broadcast.txHash ?? null;
  } else if (live) {
    zkArtifact = await broadcastPhysicsClaimMainnet(attestation, {
      live,
      rpcUrl: zkRpcUrl,
      privateKey,
      operatorAddress,
      network: "zksync-era",
      getZkBalance: async () => operatorZkWei,
      getZkGasPrice: async () => zkGasPrice,
      getZkTransactionCount: async (addr) => zkClient.getTransactionCount({ address: addr }),
    });

    if (zkArtifact.broadcast.status === "BROADCAST") {
      chosenNetwork = "zksync-era";
      txHash = zkArtifact.broadcast.txHash ?? null;
      blockers.length = 0;
    } else {
      blockers.length = 0;
      blockers.push(...l1Artifact.broadcast.blockers.map((b) => `[L1] ${b}`));
      blockers.push(...zkArtifact.broadcast.blockers.map((b) => `[zkSync] ${b}`));
    }
  }

  let verdict: DustExperimentReport["verdict"] = "DRY_RUN";
  if (live) {
    if (chosenNetwork === "ethereum-mainnet") verdict = "BROADCAST_L1";
    else if (chosenNetwork === "zksync-era") verdict = "BROADCAST_ZKSYNC";
    else verdict = "FAIL_CLOSED";
  }

  const keyedBalance = balances.find((b) => b.keyed);
  const honestSummary =
    verdict === "BROADCAST_L1"
      ? `L1 attestation broadcast with keyed wallet ${operatorAddress}. NOT physics proof.`
      : verdict === "BROADCAST_ZKSYNC"
        ? `zkSync Era attestation broadcast (L1 unfunded) with keyed wallet ${operatorAddress}. NOT physics proof.`
        : live
          ? `FAIL_CLOSED — keyed wallet ${operatorAddress} L1=${operatorL1Wei} wei zk=${operatorZkWei} wei; min L1=${minGas.l1MinSelfTxWei} min zk=${minGas.zkMinSelfTxWei}. Legacy vault holds dust but needs vault key. Attestation JSON only.`
          : `Dry-run complete — ${evidence.solved ? "experiment solved" : "experiment incomplete"}; total dust ${sumRecoverableWei(balances)} wei across scanned wallets.`;

  const report: DustExperimentReport = {
    kind: DUST_EXPERIMENT_KIND,
    version: DUST_EXPERIMENT_VERSION,
    updatedAt: new Date().toISOString(),
    mode: live ? "live" : "dry-run",
    seed,
    balances,
    minGas,
    totalRecoverableWei: sumRecoverableWei(balances).toString(),
    localExperiment: {
      solved: evidence.solved,
      evidencePath: "/treasure/er-epr-p2p-evidence.json",
      attestationRoot: attestation.attestationRoot,
    },
    attestationPath: PHYSICS_CLAIM_PATH,
    broadcast: {
      l1: l1Artifact.broadcast,
      zksync: zkArtifact?.broadcast ?? null,
      chosenNetwork,
      txHash,
    },
    signer: {
      address: privateKey ? operatorAddress : null,
      source: signerSource,
      matchesLegacyVault,
      matchesNewVault,
    },
    verdict,
    blockers: live && verdict === "FAIL_CLOSED" ? [...new Set(blockers)] : [],
    honestSummary,
  };

  if (keyedBalance && !keyedBalance.l1FundedForSelfTx && !keyedBalance.zkFundedForSelfTx && live) {
    report.blockers.push(
      `Keyed wallet ${operatorAddress} has no spendable dust on L1 or zkSync for self-tx anchor.`,
    );
  }

  return { report, evidence, l1Artifact, zkArtifact };
}

export function serializeDustExperimentReport(report: DustExperimentReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
