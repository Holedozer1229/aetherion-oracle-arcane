/**
 * zkStarknet mainnet claim — 137 ETH booty from SKYNT genesis → Ethereum/zkSync vault.
 * Composes existing stark-bridge proof + SKYNT state signature into a mainnet claim artifact.
 */

import { encodeFunctionData, isHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";

export const ZKSTARKNET_CLAIM_PATH = "/treasure/zkstarknet-mainnet-claim.json";
export const STARK_BRIDGE_CLAIM_PATH = "/treasure/stark-bridge-claim-1814332222_88b0.json";
export const SKYNT_SOURCE_WALLET = "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A";
export const SKYNT_LEDGER_ADDR = "skynt:262067626b978d9ae83188315005847b6b8546b6";

/** SphinxZKStarknetBridge on zkSync Era mainnet (vault proxy). */
export const ZKSTARKNET_BRIDGE_CONTRACT = TREASURE_VAULT;
export const ZKSYNC_ERA_CHAIN_ID = 324;

/**
 * claimStarkProof msg.value MUST be 0.
 * The 137 ETH is released FROM the contract balance — attaching it as tx value
 * would require the signer to hold 137 ETH and would fail closed.
 */
export const CLAIM_TX_VALUE_WEI = "0";

export const CLAIM_STARK_PROOF_ABI = [
  {
    type: "function",
    name: "claimStarkProof",
    stateMutability: "payable",
    inputs: [
      { name: "lockCommitment", type: "bytes32" },
      { name: "nonce", type: "uint256" },
      { name: "stateSig", type: "bytes32" },
      { name: "traceRoot", type: "bytes32" },
    ],
    outputs: [{ name: "claimed", type: "bool" }],
  },
] as const;

export type StarkBridgeClaimInput = {
  kind: string;
  stateSig: string;
  lock: {
    source: string;
    l2Dest: string;
    amountEth: number;
    amountWei: string;
    commitment: string;
  };
  vaa: {
    sourceChain: string;
    destChain: string;
    sourceAddr: string;
    destAddr: string;
    l2BridgeDest: string;
    nonce: number;
    hash: string;
  };
  guardianQuorum: { met: boolean };
  starkProof: {
    traceRoot: string;
    transcript: string;
    queries: Array<{ verified: boolean }>;
    traceLength?: number;
    sound?: boolean;
    publicInputs?: Record<string, string>;
  };
};

export type SkyntExportInput = {
  wallet?: { address?: string; balanceEth?: number | string; externalWallet?: string };
  signature?: string;
  skynt_meta?: {
    wallet_address?: string;
    external_wallet?: string;
    balances?: { ETH?: string | number };
  };
};

export type ZkStarknetMainnetClaim = {
  kind: "sphinx-zkstarknet-mainnet-claim";
  version: string;
  generatedAt: string;
  amountEth: number;
  amountWei: string;
  source: {
    starknet: string;
    skyntLedger: string;
    evmSource: string;
  };
  dest: {
    ethereumMainnet: string;
    zksyncEra: string;
    solanaDeployHint: string;
  };
  stark: {
    traceRoot: Hex;
    transcript: Hex;
    stateSig: Hex;
    queriesVerified: number;
    guardianQuorumMet: boolean;
  };
  lock: {
    commitment: Hex;
    nonce: number;
    vaaHash: Hex;
  };
  mainnetClaim: {
    network: "zksync-era-mainnet";
    chainId: number;
    contract: string;
    function: "claimStarkProof";
    calldata: Hex;
    valueWei: string;
    status: "READY_TO_BROADCAST" | "BROADCAST" | "FAILED";
    txHash?: string;
  };
};

function asBytes32(hex: string): Hex {
  const h = hex.startsWith("0x") ? hex : `0x${hex}`;
  if (!isHex(h) || h.length !== 66) {
    throw new Error(`invalid bytes32: ${hex.slice(0, 18)}…`);
  }
  return h as Hex;
}

export function encodeZkStarknetClaimCalldata(input: {
  lockCommitment: Hex;
  nonce: bigint;
  stateSig: Hex;
  traceRoot: Hex;
}): Hex {
  return encodeFunctionData({
    abi: CLAIM_STARK_PROOF_ABI,
    functionName: "claimStarkProof",
    args: [input.lockCommitment, input.nonce, input.stateSig, input.traceRoot],
  });
}

export function validateStarkBridgeClaim(raw: StarkBridgeClaimInput): string[] {
  const errors: string[] = [];
  if (raw.kind !== "sphinx-zkevm-stark-bridge-claim") {
    errors.push("unexpected stark bridge kind");
  }
  if (!raw.guardianQuorum?.met) errors.push("guardian quorum not met");
  const verified = raw.starkProof?.queries?.filter((q) => q.verified).length ?? 0;
  if (verified < 5) errors.push("stark proof queries insufficient");
  if (Math.abs(raw.lock.amountEth - CANONICAL_BOOTY_ETH) > 0.001) {
    errors.push("lock amount mismatch vs canonical booty");
  }
  return errors;
}

export function buildZkStarknetMainnetClaim(
  stark: StarkBridgeClaimInput,
  skynt?: SkyntExportInput | null,
  solanaDeployWallet = "",
): ZkStarknetMainnetClaim {
  const errors = validateStarkBridgeClaim(stark);
  if (errors.length) throw new Error(errors.join("; "));

  const stateSig = asBytes32(stark.stateSig);
  const lockCommitment = asBytes32(stark.lock.commitment);
  const traceRoot = asBytes32(stark.starkProof.traceRoot);
  const nonce = BigInt(stark.vaa.nonce);

  if (skynt?.signature && asBytes32(skynt.signature) !== stateSig) {
    throw new Error("SKYNT export signature mismatch vs stark bridge stateSig");
  }

  const calldata = encodeZkStarknetClaimCalldata({
    lockCommitment,
    nonce,
    stateSig,
    traceRoot,
  });

  return {
    kind: "sphinx-zkstarknet-mainnet-claim",
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    amountEth: stark.lock.amountEth,
    amountWei: stark.lock.amountWei,
    source: {
      starknet: "starknet-mainnet",
      skyntLedger: skynt?.wallet?.address ?? skynt?.skynt_meta?.wallet_address ?? SKYNT_LEDGER_ADDR,
      evmSource: stark.lock.source,
    },
    dest: {
      ethereumMainnet: TREASURE_VAULT,
      zksyncEra: stark.lock.l2Dest,
      solanaDeployHint: solanaDeployWallet,
    },
    stark: {
      traceRoot,
      transcript: asBytes32(stark.starkProof.transcript),
      stateSig,
      queriesVerified: stark.starkProof.queries.filter((q) => q.verified).length,
      guardianQuorumMet: stark.guardianQuorum.met,
    },
    lock: {
      commitment: lockCommitment,
      nonce: stark.vaa.nonce,
      vaaHash: asBytes32(stark.vaa.hash),
    },
    mainnetClaim: {
      network: "zksync-era-mainnet",
      chainId: ZKSYNC_ERA_CHAIN_ID,
      contract: ZKSTARKNET_BRIDGE_CONTRACT,
      function: "claimStarkProof",
      calldata,
      valueWei: CLAIM_TX_VALUE_WEI,
      status: "READY_TO_BROADCAST",
    },
  };
}
