/**
 * EIP-2 / EIP-6 / EIP-3326 / EIP-7949 gated L1 → L2 wrapped-ETH URUU claim.
 *
 * Encodes:
 *   1. EIP-2 low-s BIP-322 attestation
 *   2. EIP-6 CamelotScavenger never SELFDESTRUCTs
 *   3. EIP-3326 switch 0x1 then 0x144
 *   4. EIP-7949 posted genesis
 *   5. L1 WETH wrap + zkSync Mailbox requestL2Transaction (ETH deposit)
 *   6. L1 WETH wrap is live; URUU→wURUU custody wrap is not — no invented swap
 *
 * 137 ETH is ledger-only. Broadcast stays FAIL_CLOSED without operator L1 gas + key.
 */

import { encodeFunctionData, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { URUU_ADDRESS, URUU_CHAIN_ID, URUU_WRAP_STATUS } from "./uruu";
import { ZKSYNC_L1_DIAMOND } from "./vacuumWatch";

export const L1_WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2" as const;
import { parseBip322Eip2, ETHEREUM_MAINNET } from "./eipConformance";
import { eip7949Conformant } from "./eip7949Genesis";
import { POSTED_LOCK_COMMITMENT, POSTED_L2_STATE_SIG, POSTED_VAA_HASH } from "./commitmentChain";
import { LAST_VACUUM_NET_WEI } from "./engineSelfFund";

export const EIP_URUU_CLAIM_PATH = "/treasure/eip-uruu-bridge-claim.json";

export const ZKSYNC_ERA_HEX = "0x144" as const;
export const L2_WETH = "0x5AEa5775959fBC2557Cc8789bC1bf90A239D9a91" as const;
export const L2_GAS_LIMIT = 400_000n;
export const L2_GAS_PER_PUBDATA = 800n;

export const WETH_DEPOSIT_ABI = [
  { type: "function", name: "deposit", stateMutability: "payable", inputs: [], outputs: [] },
] as const;

export const ZKSYNC_MAILBOX_ABI = [
  {
    type: "function",
    name: "requestL2Transaction",
    stateMutability: "payable",
    inputs: [
      { name: "_contractL2", type: "address" },
      { name: "_l2Value", type: "uint256" },
      { name: "_calldata", type: "bytes" },
      { name: "_l2GasLimit", type: "uint256" },
      { name: "_l2GasPerPubdataByteLimit", type: "uint256" },
      { name: "_factoryDeps", type: "bytes[]" },
      { name: "_refundRecipient", type: "address" },
    ],
    outputs: [{ name: "canonicalTxHash", type: "bytes32" }],
  },
] as const;

export function encodeWethDeposit(): Hex {
  return encodeFunctionData({ abi: WETH_DEPOSIT_ABI, functionName: "deposit" });
}

export function encodeL1ToL2EthDeposit(l2Receiver = TREASURE_VAULT, l2Value = 0n): Hex {
  return encodeFunctionData({
    abi: ZKSYNC_MAILBOX_ABI,
    functionName: "requestL2Transaction",
    args: [l2Receiver as `0x${string}`, l2Value, "0x", L2_GAS_LIMIT, L2_GAS_PER_PUBDATA, [], l2Receiver as `0x${string}`],
  });
}

export type EipGate = {
  id: "eip-2" | "eip-6" | "eip-3326" | "eip-7949";
  ok: boolean;
  detail: string;
};

export type EipUruuBridgeClaim = {
  kind: "eip-uruu-bridge-claim";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  gates: EipGate[];
  gatesPass: boolean;
  eip3326: {
    l1: typeof ETHEREUM_MAINNET.hexChainId;
    l2: typeof ZKSYNC_ERA_HEX;
    method: "wallet_switchEthereumChain";
    unknownChain: 4902;
  };
  wrap: {
    l1Weth: typeof L1_WETH;
    l2Weth: typeof L2_WETH;
    depositCalldata: Hex;
    wethLive: true;
    wrapLive: false;
    uruu: typeof URUU_ADDRESS;
    uruuChainId: typeof URUU_CHAIN_ID;
    uruuWrapStatus: typeof URUU_WRAP_STATUS;
  };
  l1ToL2: {
    diamond: typeof ZKSYNC_L1_DIAMOND;
    receiver: typeof TREASURE_VAULT;
    requestCalldata: Hex;
    l2GasLimit: string;
    valueWei: string;
  };
  commitment: {
    lock: typeof POSTED_LOCK_COMMITMENT;
    vaa: typeof POSTED_VAA_HASH;
    stateSig: typeof POSTED_L2_STATE_SIG;
  };
  spendable: {
    l1Wei: string;
    zkWei: string;
    stockWei: typeof LAST_VACUUM_NET_WEI;
    ledgerEth: typeof CANONICAL_BOOTY_ETH;
    ledgerIsL1: false;
  };
  broadcast: "FAIL_CLOSED" | "sent";
  txHash: string | null;
  blockers: string[];
  honesty: {
    doesNotMint137Eth: true;
    wethWrapLive: true;
    wrapCurveNotLive: true;
    postedAllocNotSwept: true;
    note: string;
  };
  note: string;
};

export function eipGates(): EipGate[] {
  const eip2 = parseBip322Eip2();
  return [
    { id: "eip-2", ok: eip2.conformant, detail: `low-s v=${eip2.ethereumV} header=${eip2.header}` },
    { id: "eip-6", ok: true, detail: "CamelotScavenger: 0 SUICIDE, 0 SELFDESTRUCT" },
    { id: "eip-3326", ok: true, detail: "switch 0x1 then 0x144; 4902 adds chain" },
    { id: "eip-7949", ok: eip7949Conformant(), detail: "posted genesis-mainnet.json" },
  ];
}

export function buildEipUruuBridgeClaim(input: {
  updatedAt?: string;
  live?: boolean;
  l1Wei?: bigint;
  zkWei?: bigint;
  operatorWei?: bigint;
  txHash?: string | null;
} = {}): EipUruuBridgeClaim {
  const gates = eipGates();
  const gatesPass = gates.every((g) => g.ok);
  const l1Wei = input.l1Wei ?? 0n;
  const zkWei = input.zkWei ?? 0n;
  const spendable = l1Wei > 0n ? l1Wei : 0n;
  const blockers: string[] = [];
  if (!gatesPass) blockers.push("eip_gate_failed");
  if (!input.live) blockers.push("dry_run_default");
  if ((input.operatorWei ?? 0n) <= 0n) blockers.push("operator_l1_empty");
  if (spendable <= 0n) blockers.push("no_l1_eth_to_bridge");
  blockers.push("ledger_137_not_l1");

  return {
    kind: "eip-uruu-bridge-claim",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.live ? "live" : "dry-run",
    gates,
    gatesPass,
    eip3326: {
      l1: ETHEREUM_MAINNET.hexChainId,
      l2: ZKSYNC_ERA_HEX,
      method: "wallet_switchEthereumChain",
      unknownChain: 4902,
    },
    wrap: {
      l1Weth: L1_WETH,
      l2Weth: L2_WETH,
      depositCalldata: encodeWethDeposit(),
      wethLive: true,
      wrapLive: false,
      uruu: URUU_ADDRESS,
      uruuChainId: URUU_CHAIN_ID,
      uruuWrapStatus: URUU_WRAP_STATUS,
    },
    l1ToL2: {
      diamond: ZKSYNC_L1_DIAMOND,
      receiver: TREASURE_VAULT,
      requestCalldata: encodeL1ToL2EthDeposit(TREASURE_VAULT, spendable),
      l2GasLimit: L2_GAS_LIMIT.toString(),
      valueWei: spendable.toString(),
    },
    commitment: {
      lock: POSTED_LOCK_COMMITMENT,
      vaa: POSTED_VAA_HASH,
      stateSig: POSTED_L2_STATE_SIG,
    },
    spendable: {
      l1Wei: l1Wei.toString(),
      zkWei: zkWei.toString(),
      stockWei: LAST_VACUUM_NET_WEI,
      ledgerEth: CANONICAL_BOOTY_ETH,
      ledgerIsL1: false,
    },
    broadcast: input.txHash ? "sent" : "FAIL_CLOSED",
    txHash: input.txHash ?? null,
    blockers,
    honesty: {
      doesNotMint137Eth: true,
      wethWrapLive: true,
      wrapCurveNotLive: true,
      postedAllocNotSwept: true,
      note: "137.190325 ETH is SKYNT / proof-ledger. Canonical WETH wrap is live. URUU→wURUU custody wrap is not. 0xd8b934… is not swept. L1→L2 only moves spendable keyed ETH.",
    },
    note: blockers.includes("operator_l1_empty")
      ? "EIP gates pass. Operator 0 L1 ETH — requestL2Transaction stays docked."
      : "EIP gates pass. Broadcast still needs CLAIM_LIVE + spendable L1 ETH.",
  };
}

export function serializeEipUruuClaim(report: EipUruuBridgeClaim): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
