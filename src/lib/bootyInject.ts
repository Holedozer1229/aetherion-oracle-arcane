/**
 * Booty mainnet injection — deploy SphinxBootyBridge + L1 claimStarkProof release.
 */

import { concatHex, encodeDeployData, getContractAddress, padHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { encodeZkStarknetClaimCalldata } from "./zkStarknetClaim";
import { CREATE2_SALT } from "./skyntProvenance";

export const INJECT_STATUS_PATH = "/treasure/inject-booty-status.json";
export const SPHINX_BOOTY_BRIDGE_BYTECODE_PATH =
  "build/contracts/contracts_SphinxBootyBridge_sol_SphinxBootyBridge.bin";
export const CREATE2_FACTORY = "0x4e59b44847b379578588920cA78FbF26c0B4956C" as const;
export const ETHEREUM_MAINNET_CHAIN_ID = 1;
/** Genesis extraData / attestation salt, left-padded to bytes32. */
export const GENESIS_CREATE2_SALT = padHex(CREATE2_SALT, { size: 32 });

/** Predict SphinxBootyBridge address at the genesis CREATE2 salt (empty berth). */
export function predictSphinxBridgeAddress(initCode: Hex): `0x${string}` {
  return getContractAddress({
    opcode: "CREATE2",
    from: CREATE2_FACTORY,
    salt: GENESIS_CREATE2_SALT,
    bytecode: initCode,
  });
}

/** Arachnid factory calldata: salt ‖ initCode. */
export function encodeCreate2FactoryCall(initCode: Hex, salt: Hex = GENESIS_CREATE2_SALT): Hex {
  return concatHex([salt, initCode]);
}

export const SPHINX_BOOTY_BRIDGE_ABI = [
  {
    type: "constructor",
    inputs: [
      { name: "_stateSig", type: "bytes32" },
      { name: "_vault", type: "address" },
      { name: "_bootyWei", type: "uint256" },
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
    ],
    outputs: [{ name: "claimed", type: "bool" }],
  },
  {
    type: "function",
    name: "depositBooty",
    stateMutability: "payable",
    inputs: [],
  },
  {
    type: "function",
    name: "contractBalance",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export type InjectBootyStatus = {
  kind: "inject-booty-status";
  version: "1.0.0";
  updatedAt: string;
  vault: string;
  canonicalEthBooty: number;
  bootyWei: string;
  bridgeContract: string | null;
  chainId: number;
  stateSig: string;
  blockers: string[];
  steps: string[];
  claim?: {
    calldata: Hex;
    status: string;
    txHash?: string;
  };
  deployTxHash?: string;
};

export function bootyWeiString(): string {
  return BigInt(Math.floor(CANONICAL_BOOTY_ETH * 1e18)).toString();
}

export function encodeBridgeConstructor(
  bytecode: Hex,
  stateSig: Hex,
  vault = TREASURE_VAULT,
  bootyWei?: bigint,
): Hex {
  const wei = bootyWei ?? BigInt(bootyWeiString());
  return encodeDeployData({
    abi: SPHINX_BOOTY_BRIDGE_ABI,
    bytecode,
    args: [stateSig, vault as `0x${string}`, wei],
  });
}

export function buildL1ClaimCalldata(input: {
  lockCommitment: Hex;
  nonce: bigint;
  stateSig: Hex;
  traceRoot: Hex;
}): Hex {
  return encodeZkStarknetClaimCalldata(input);
}

export function buildInjectStatus(partial: Partial<InjectBootyStatus> = {}): InjectBootyStatus {
  const blockers = [...(partial.blockers ?? [])];
  if (!partial.bridgeContract) {
    blockers.push("Deploy SphinxBootyBridge: npm run inject:booty");
  }
  return {
    kind: "inject-booty-status",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    vault: TREASURE_VAULT,
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    bootyWei: bootyWeiString(),
    bridgeContract: partial.bridgeContract ?? null,
    chainId: ETHEREUM_MAINNET_CHAIN_ID,
    stateSig: partial.stateSig ?? "",
    blockers: [...new Set(blockers)],
    steps: [
      "Deploy SphinxBootyBridge on Ethereum L1",
      "Fund bridge: depositBooty() or captain's cut treasury → vault",
      "Broadcast claimStarkProof (value 0) — releases ETH to vault",
      "npm run swap:booty — vault ETH → SOL",
    ],
    claim: partial.claim,
    deployTxHash: partial.deployTxHash,
  };
}
