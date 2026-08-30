/**
 * Wrap rails — what is actually live vs what is still a calculator.
 *
 * Live today: canonical L1 WETH deposit/withdraw. Anyone with a wallet can wrap
 * their own ETH. That is not URUU→wURUU and not 137 ETH.
 *
 * Not live: zkSync URUU lock → Solana wURUU mint. No custody bridge exists.
 */

import { encodeFunctionData, type Hex } from "viem";
import { L1_WETH, L2_WETH, encodeL1ToL2EthDeposit, encodeWethDeposit } from "./eipUruuBridgeClaim";
import { URUU_ADDRESS, URUU_WRAP_STATUS } from "./uruu";
import { ZKSYNC_L1_DIAMOND } from "./vacuumWatch";
import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";

export const WRAP_LIVE_PATH = "/treasure/wrap-live.json";
export const WRAP_LIVE_API = "/api/wrap-live";
export const WETH_WRAP_STATUS = "Live";
export const WETH_EXPLORER = `https://etherscan.io/token/${L1_WETH}`;

export const WETH_WITHDRAW_ABI = [
  {
    type: "function",
    name: "withdraw",
    stateMutability: "nonpayable",
    inputs: [{ name: "wad", type: "uint256" }],
    outputs: [],
  },
] as const;

export function encodeWethWithdraw(wad: bigint): Hex {
  return encodeFunctionData({ abi: WETH_WITHDRAW_ABI, functionName: "withdraw", args: [wad] });
}

export type WrapRailId = "weth" | "l1-l2" | "uruu-wuruu" | "curve";

export type WrapRail = {
  id: WrapRailId;
  label: string;
  live: boolean;
  detail: string;
};

export type WrapLiveView = {
  kind: "wrap-live";
  version: "1.0.0";
  updatedAt: string;
  weth: {
    status: typeof WETH_WRAP_STATUS;
    live: true;
    l1: typeof L1_WETH;
    l2: typeof L2_WETH;
    depositCalldata: Hex;
    explorer: typeof WETH_EXPLORER;
  };
  mailbox: {
    diamond: typeof ZKSYNC_L1_DIAMOND;
    protocolLive: true;
    note: string;
  };
  uruu: {
    address: typeof URUU_ADDRESS;
    wrapStatus: typeof URUU_WRAP_STATUS;
    custodyWrapLive: false;
  };
  rails: WrapRail[];
  probes: {
    wethHasCode: boolean;
    mailboxHasCode: boolean;
    uruuHasCode: boolean;
    fairLatticeMainnet: boolean;
  };
  honesty: {
    wethWrapLive: true;
    uruuCustodyWrapLive: false;
    doesNotMint137Eth: true;
    doesNotMintWuruu: true;
    note: string;
  };
};

export function wrapRails(probes: WrapLiveView["probes"]): WrapRail[] {
  return [
    {
      id: "weth",
      label: "ETH → WETH",
      live: probes.wethHasCode,
      detail: `Canonical L1 ${L1_WETH}. User-signed deposit/withdraw.`,
    },
    {
      id: "l1-l2",
      label: "L1 ETH → zkSync",
      live: probes.mailboxHasCode,
      detail: `Mailbox ${ZKSYNC_L1_DIAMOND} is live. Moves the signer's ETH, not ${CANONICAL_BOOTY_ETH}.`,
    },
    {
      id: "uruu-wuruu",
      label: "URUU → wURUU",
      live: false,
      detail: "No zkSync lock / Solana mint bridge. Status stays Not live.",
    },
    {
      id: "curve",
      label: "wURUU bonding curve",
      live: probes.fairLatticeMainnet,
      detail: probes.fairLatticeMainnet
        ? "fair_lattice mainnet program is deployed."
        : "Calculator + Solana devnet only. Mainnet program pending wallet SOL.",
    },
  ];
}

export function buildWrapLiveView(
  input: {
    updatedAt?: string;
    wethHasCode?: boolean;
    mailboxHasCode?: boolean;
    uruuHasCode?: boolean;
    fairLatticeMainnet?: boolean;
  } = {},
): WrapLiveView {
  const probes = {
    wethHasCode: input.wethHasCode ?? true,
    mailboxHasCode: input.mailboxHasCode ?? true,
    uruuHasCode: input.uruuHasCode ?? true,
    fairLatticeMainnet: input.fairLatticeMainnet ?? false,
  };
  return {
    kind: "wrap-live",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    weth: {
      status: WETH_WRAP_STATUS,
      live: true,
      l1: L1_WETH,
      l2: L2_WETH,
      depositCalldata: encodeWethDeposit(),
      explorer: WETH_EXPLORER,
    },
    mailbox: {
      diamond: ZKSYNC_L1_DIAMOND,
      protocolLive: true,
      note: "requestL2Transaction is a live protocol call. Operator 0 L1 ETH does not disable a funded user wallet.",
    },
    uruu: {
      address: URUU_ADDRESS,
      wrapStatus: URUU_WRAP_STATUS,
      custodyWrapLive: false,
    },
    rails: wrapRails(probes),
    probes,
    honesty: {
      wethWrapLive: true,
      uruuCustodyWrapLive: false,
      doesNotMint137Eth: true,
      doesNotMintWuruu: true,
      note: `${CANONICAL_BOOTY_ETH} ETH is ledger-only. Wrapping WETH does not mint wURUU or claim Satoshi genesis.`,
    },
  };
}

export function serializeWrapLive(view: WrapLiveView): string {
  return `${JSON.stringify(view, null, 2)}\n`;
}

export { encodeL1ToL2EthDeposit, encodeWethDeposit };
