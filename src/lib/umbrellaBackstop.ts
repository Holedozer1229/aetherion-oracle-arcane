/**
 * Umbrella / backstop — own-protocol recovery only.
 *
 * Official rails: zkSync native finalize, merkle claim of documented leftover,
 * hierarchy backstop → vault reserve → socialize (ledger, not minted ETH).
 * Mettalex-style P2P is a plan, not a live agent network.
 *
 * Refuses stranger Wormhole/Portal VAAs, Bitcoin genesis, and 0xd8b934….
 * 137 ETH is not injected. Deploy fail-closes without operator L1 gas.
 */

import { concat, encodePacked, keccak256, pad, type Hex } from "viem";
import { TREASURE_VAULT, CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI } from "./engineSelfFund";
import {
  BITCOIN_GENESIS_ADDRESS,
  CREATE2_FACTORY,
  CREATE2_SALT32 as EXCAL_SALT32,
  EXCAL_POSTED_ALLOC,
  factoryCalldata,
  predictExcalCreate2,
} from "./eip7949Excal";
import { ZKSYNC_L1_DIAMOND } from "./vacuumWatch";

export const UMBRELLA_STATUS_PATH = "/treasure/umbrella-recovery.json";
export const UMBRELLA_BYTECODE_PATH = "build/contracts/contracts_UmbrellaBackstop_sol_UmbrellaBackstop.bin";
export const UMBRELLA_SALT_SHORT = "0x756d6272" as const;
export const UMBRELLA_SALT32 = pad(UMBRELLA_SALT_SHORT, { size: 32 });

/** Arachnid CREATE2 of UmbrellaBackstop(vault, vault) · salt 0x756d6272 · solc 0.8.19 */
export const UMBRELLA_CREATE2_PREDICTED = "0xFc6C6be808783b8e44C86474aCf7f2acAF4e9616" as const;

export type RecoveryRailId =
  | "official-native-zksync"
  | "merkle-own-claim"
  | "umbrella-backstop"
  | "reserve-vault"
  | "socialize-deficit"
  | "mettalex-p2p";

export type RecoveryRail = {
  id: RecoveryRailId;
  title: string;
  status: "ready-encoded" | "fail-closed" | "plan-only";
  live: false;
  note: string;
};

export type UmbrellaRecovery = {
  kind: "umbrella-recovery";
  version: "1.0.0";
  updatedAt: string;
  factory: typeof CREATE2_FACTORY;
  salt: typeof UMBRELLA_SALT_SHORT;
  salt32: Hex;
  owner: typeof TREASURE_VAULT;
  reserve: typeof TREASURE_VAULT;
  predicted: `0x${string}` | null;
  predictedHasCode: boolean;
  predictedWei: string;
  hierarchy: ["backstop", "reserve", "socialize"];
  rails: RecoveryRail[];
  ownLeaf: { beneficiary: typeof TREASURE_VAULT; amountWei: typeof LAST_VACUUM_NET_WEI; hash: Hex };
  refused: string[];
  broadcast: "FAIL_CLOSED" | "sent";
  txHash: string | null;
  blockers: string[];
  honesty: {
    doesNotMint137Eth: true;
    doesNotSweepStrangers: true;
    doesNotSweepPostedAlloc: true;
    bitcoinGenesisAttestationOnly: true;
    mettalexNotLive: true;
    ghostGalleonEth: typeof CANONICAL_BOOTY_ETH;
    note: string;
  };
  note: string;
};

export function umbrellaLeaf(beneficiary = TREASURE_VAULT, amountWei = LAST_VACUUM_NET_WEI): Hex {
  return keccak256(encodePacked(["address", "uint256"], [beneficiary as `0x${string}`, BigInt(amountWei)]));
}

export function encodeUmbrellaInitCode(
  creationBytecode: Hex,
  owner: `0x${string}` = TREASURE_VAULT,
  reserve: `0x${string}` = TREASURE_VAULT,
): Hex {
  return concat([creationBytecode, pad(owner, { size: 32 }), pad(reserve, { size: 32 })]);
}

export function predictUmbrellaCreate2(initCode: Hex): `0x${string}` {
  return predictExcalCreate2(initCode, CREATE2_FACTORY, UMBRELLA_SALT32);
}

export function recoveryRails(): RecoveryRail[] {
  return [
    {
      id: "official-native-zksync",
      title: "Official zkSync native withdraw + finalizeEthWithdrawal",
      status: "ready-encoded",
      live: false,
      note: `L2 leftover → L1 diamond ${ZKSYNC_L1_DIAMOND}. Needs vault key + merkle proof. Own vault only.`,
    },
    {
      id: "merkle-own-claim",
      title: "Merkle claim of documented leftover",
      status: "fail-closed",
      live: false,
      note: "Leaf is vault + last vacuum stock. Empty proof only after owner files that leaf as root. Not 137 ETH.",
    },
    {
      id: "umbrella-backstop",
      title: "Umbrella injects only ETH this contract holds",
      status: "fail-closed",
      live: false,
      note: "receive() / injectAndCover. CREATE2 pending gas. Cannot print liquidity.",
    },
    {
      id: "reserve-vault",
      title: "DAO / vault reserve",
      status: "fail-closed",
      live: false,
      note: "Reserve is the treasure vault. No silent pull — vault key must send.",
    },
    {
      id: "socialize-deficit",
      title: "Socialize uncovered amount as a deficit ledger",
      status: "plan-only",
      live: false,
      note: "Records socializedDeficitWei. Does not mint tokens or 137 ETH.",
    },
    {
      id: "mettalex-p2p",
      title: "Mettalex-style P2P agent swap",
      status: "plan-only",
      live: false,
      note: "No live agents, no custodial third-party. Atomic swap only if both sides sign later.",
    },
  ];
}

export function buildUmbrellaRecovery(input: {
  updatedAt?: string;
  predicted?: `0x${string}` | null;
  predictedHasCode?: boolean;
  predictedWei?: bigint;
  live?: boolean;
  operatorWei?: bigint;
  deployCostWei?: bigint;
  txHash?: string | null;
} = {}): UmbrellaRecovery {
  const blockers: string[] = [];
  if (!input.predicted) blockers.push("bytecode_missing");
  if (!input.live) blockers.push("dry_run_default");
  if (!input.operatorWei || input.operatorWei < (input.deployCostWei ?? 1n)) {
    blockers.push("operator_l1_empty");
  }
  if (input.predictedHasCode) blockers.push("already_deployed");
  blockers.push("backstop_unfunded");
  blockers.push("ledger_137_not_l1");

  if (UMBRELLA_SALT32 === EXCAL_SALT32) blockers.push("salt_collision_excal");

  return {
    kind: "umbrella-recovery",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    factory: CREATE2_FACTORY,
    salt: UMBRELLA_SALT_SHORT,
    salt32: UMBRELLA_SALT32,
    owner: TREASURE_VAULT,
    reserve: TREASURE_VAULT,
    predicted: input.predicted ?? null,
    predictedHasCode: !!input.predictedHasCode,
    predictedWei: (input.predictedWei ?? 0n).toString(),
    hierarchy: ["backstop", "reserve", "socialize"],
    rails: recoveryRails(),
    ownLeaf: {
      beneficiary: TREASURE_VAULT,
      amountWei: LAST_VACUUM_NET_WEI,
      hash: umbrellaLeaf(),
    },
    refused: [
      "stranger_wormhole_vaa",
      "stranger_portal",
      BITCOIN_GENESIS_ADDRESS,
      EXCAL_POSTED_ALLOC,
      "137_eth_ledger",
    ],
    broadcast: input.txHash ? "sent" : "FAIL_CLOSED",
    txHash: input.txHash ?? null,
    blockers,
    honesty: {
      doesNotMint137Eth: true,
      doesNotSweepStrangers: true,
      doesNotSweepPostedAlloc: true,
      bitcoinGenesisAttestationOnly: true,
      mettalexNotLive: true,
      ghostGalleonEth: CANONICAL_BOOTY_ETH,
      note: "Umbrella pays only ETH it holds. Official recovery is zkSync native finalize of own leftover. Mettalex P2P is not live. 0xd8b934… is not swept.",
    },
    note: input.predictedHasCode
      ? "Umbrella CREATE2 has code. Still unfunded — inject before any cover."
      : "Umbrella CREATE2 predicted. Operator 0 L1 ETH — deploy stays docked. Hierarchy cannot inject 137 ETH.",
  };
}

export function serializeUmbrellaRecovery(report: UmbrellaRecovery): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export { factoryCalldata, UMBRELLA_SALT32 as umbrellaSalt32 };
