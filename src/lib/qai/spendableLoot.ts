/**
 * Spendable loot — real L1 wei vs proof-ledger booty.
 *
 * Scans operator keys and on-chain dust. Never claims 137 ETH is spendable.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_BOOTY_ETH,
  TREASURE_VAULT,
  ETH_USD_ORACLE,
} from "../pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "../zkStarknetClaim";
import { LAST_VACUUM_NET_WEI, weiToEth } from "../engineSelfFund";
import { SPENDABILITY_PLAYBOOK_PATH } from "./spendabilityPlaybook";

export const SPENDABLE_LOOT_KIND = "spendable-loot";
export const SPENDABLE_LOOT_VERSION = "1.0.0";
export const SPENDABLE_LOOT_PATH = "/treasure/surprise/spendable-loot.json";
export const SPENDABLE_LOOT_HTML = "/treasure/surprise/spendable-loot.html";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");

export type WalletBalance = {
  address: string;
  label: string;
  wei: string;
  eth: number;
  keyControlled: boolean;
  spendable: boolean;
  note: string;
};

export type SpendableLootLive = {
  gasExport: WalletBalance;
  exportSender: WalletBalance;
  vaultL1: WalletBalance;
  vaultZk: WalletBalance;
  skyntPortfolio: WalletBalance;
  spendableNowWei: string;
  spendableNowEth: number;
  lockedDustWei: string;
  lockedDustEth: number;
  proofLedgerEth: number;
  gapEth: number;
};

export type SpendableLoot = {
  kind: typeof SPENDABLE_LOOT_KIND;
  version: typeof SPENDABLE_LOOT_VERSION;
  updatedAt: string;
  title: string;
  revelation: string;
  twist: string;
  verdict: "SPENDABLE_MICRO" | "NOT_SPENDABLE";
  live: SpendableLootLive;
  transfer: {
    maxSendEth: number;
    maxSendWei: string;
    from: string;
    command: string;
    gasReserveEth: number;
  };
  unlock: {
    vaultKeyEnv: string;
    vaultKeySet: boolean;
    zksyncRecoverableEth: number;
    vacuumStockEth: number;
    combinedIfUnlockedEth: number;
  };
  proofLedger: {
    canonicalEth: number;
    spendableOnL1: false;
    classification: "proof_ledger_only";
    vault: string;
  };
  routes: {
    playbook: string;
    pirateSurprise: string;
    gasStatus: string;
    realTransfer: string;
  };
  verify: {
    audit: string;
    gasUse: string;
    opens: string;
  };
  honesty: {
    doesNotMint137Eth: true;
    proofLedgerNotSpendable: true;
    microDustOnly: true;
    note: string;
  };
};

export type LiveBalanceInput = {
  gasExport: { address: string; wei: bigint; keyControlled: boolean };
  exportSender: { address: string; wei: bigint; keyControlled: boolean };
  vaultL1: { wei: bigint };
  vaultZk: { wei: bigint };
  skyntPortfolio: { wei: bigint };
  vaultKeySet: boolean;
};

function walletRow(
  address: string,
  label: string,
  wei: bigint,
  keyControlled: boolean,
  note: string,
): WalletBalance {
  const eth = Number(wei) / 1e18;
  return {
    address,
    label,
    wei: wei.toString(),
    eth,
    keyControlled,
    spendable: keyControlled && wei > 0n,
    note,
  };
}

export function computeSpendableLootLive(input: LiveBalanceInput): SpendableLootLive {
  const gasReserve = 150_000_000_000_000n; // 0.00015 ETH
  const gasFee = 21_000n * 30_000_000_000n; // ~21k @ 30 gwei est.
  const spendableWei =
    input.gasExport.keyControlled && input.gasExport.wei > gasFee + gasReserve
      ? input.gasExport.wei - gasFee - gasReserve
      : 0n;

  const lockedWei =
    input.vaultL1.wei +
    input.vaultZk.wei +
    input.skyntPortfolio.wei +
    (input.exportSender.keyControlled ? input.exportSender.wei : 0n);

  const spendableEth = Number(spendableWei) / 1e18;
  const lockedEth = Number(lockedWei) / 1e18;

  return {
    gasExport: walletRow(
      input.gasExport.address,
      "Gas export (spendable operator)",
      input.gasExport.wei,
      input.gasExport.keyControlled,
      "Primary spendable wallet — GAS_EXPORT_PRIVATE_KEY",
    ),
    exportSender: walletRow(
      input.exportSender.address,
      "Export sender",
      input.exportSender.wei,
      input.exportSender.keyControlled,
      "Dust only — EXPORT_SENDER_PRIVATE_KEY",
    ),
    vaultL1: walletRow(
      TREASURE_VAULT,
      "Treasure vault L1",
      input.vaultL1.wei,
      input.vaultKeySet,
      input.vaultKeySet ? "Recoverable with vault key" : "Locked — set TREASURE_BRIDGE_PRIVATE_KEY",
    ),
    vaultZk: walletRow(
      TREASURE_VAULT,
      "Treasure vault zkSync",
      input.vaultZk.wei,
      input.vaultKeySet,
      "~0.006665 ETH recoverable via zkSync withdraw + vault key",
    ),
    skyntPortfolio: walletRow(
      SKYNT_SOURCE_WALLET,
      "SKYNT portfolio",
      input.skyntPortfolio.wei,
      false,
      "Locked — no matching key in env",
    ),
    spendableNowWei: spendableWei.toString(),
    spendableNowEth: spendableEth,
    lockedDustWei: lockedWei.toString(),
    lockedDustEth: lockedEth,
    proofLedgerEth: CANONICAL_BOOTY_ETH,
    gapEth: CANONICAL_BOOTY_ETH - spendableEth,
  };
}

export function buildSpendableLoot(
  live: SpendableLootLive,
  opts: { vaultKeySet: boolean; now?: string },
): SpendableLoot {
  const now = opts.now ?? new Date().toISOString();
  const maxSendEth = live.spendableNowEth;
  const gasReserveEth = 0.00015;
  const zksyncRecoverable = live.vaultZk.eth;
  const vacuumStock = weiToEth(BigInt(LAST_VACUUM_NET_WEI));

  return {
    kind: SPENDABLE_LOOT_KIND,
    version: SPENDABLE_LOOT_VERSION,
    updatedAt: now,
    title: "Spendable loot",
    revelation:
      maxSendEth > 0
        ? `Real doubloons aboard: ~${maxSendEth.toFixed(6)} ETH in the gas export wallet — spendable on L1 today. The 137 ETH chest is proof-ledger only.`
        : "No spendable L1 ETH on keyed wallets right now. Proof-ledger booty remains attestation — not on-chain wei.",
    twist:
      "The pirate map shows 137 ETH. The hold shows micro-dust. Honest plunder is what's in the wallet with the key — not the SKYNT ledger line.",
    verdict: maxSendEth > 0 ? "SPENDABLE_MICRO" : "NOT_SPENDABLE",
    live,
    transfer: {
      maxSendEth,
      maxSendWei: live.spendableNowWei,
      from: live.gasExport.address,
      command: `npm run transfer:l1 -- --to YOUR_ADDRESS --amount ${Math.max(maxSendEth * 0.9, 0).toFixed(6)} --apply`,
      gasReserveEth,
    },
    unlock: {
      vaultKeyEnv: "TREASURE_BRIDGE_PRIVATE_KEY",
      vaultKeySet: opts.vaultKeySet,
      zksyncRecoverableEth: zksyncRecoverable,
      vacuumStockEth: vacuumStock,
      combinedIfUnlockedEth: zksyncRecoverable + vacuumStock + maxSendEth,
    },
    proofLedger: {
      canonicalEth: CANONICAL_BOOTY_ETH,
      spendableOnL1: false,
      classification: "proof_ledger_only",
      vault: TREASURE_VAULT,
    },
    routes: {
      playbook: SPENDABILITY_PLAYBOOK_PATH,
      pirateSurprise: "/treasure/surprise/pirate-surprise.html",
      gasStatus: "/treasure/gas-operator-status.json",
      realTransfer: "/treasure/real-l1-transfer.json",
    },
    verify: {
      audit: "npm run spendability:audit",
      gasUse: "npm run gas:use",
      opens: SPENDABLE_LOOT_HTML,
    },
    honesty: {
      doesNotMint137Eth: true,
      proofLedgerNotSpendable: true,
      microDustOnly: true,
      note: `${CANONICAL_BOOTY_ETH} ETH is proof-ledger / SKYNT only. Spendable loot = real L1 wei minus gas. Vault dust (~${(zksyncRecoverable + live.vaultL1.eth).toFixed(6)} ETH) needs vault key.`,
    },
  };
}

export function spendableLootTraceLines(s: SpendableLoot): string[] {
  const usd = s.live.spendableNowEth * ETH_USD_ORACLE;
  return [
    "SPENDABLE LOOT",
    "═".repeat(60),
    s.title.toUpperCase(),
    "",
    s.revelation,
    "",
    `verdict · ${s.verdict}`,
    `spendable now · ${s.live.spendableNowEth.toFixed(6)} ETH (~$${usd.toFixed(2)})`,
    `locked dust · ${s.live.lockedDustEth.toFixed(6)} ETH`,
    `proof ledger · ${s.proofLedger.canonicalEth} ETH (NOT spendable)`,
    "",
    `from · ${s.transfer.from}`,
    s.transfer.maxSendEth > 0 ? `send · npm run transfer:l1 -- --to ADDR --apply` : "send · blocked (no balance)",
    "",
    s.unlock.vaultKeySet
      ? `vault key · set — recover ~${s.unlock.zksyncRecoverableEth.toFixed(6)} ETH zkSync dust`
      : `vault key · missing — set ${s.unlock.vaultKeyEnv}`,
    "",
    s.honesty.note,
  ];
}

export function loadLastTransfer(): { txHash: string; amountEth: number; to: string } | null {
  const p = join(ROOT, "public/treasure/real-l1-transfer.json");
  if (!existsSync(p)) return null;
  const j = JSON.parse(readFileSync(p, "utf8")) as {
    txHash?: string;
    amountEth?: number;
    to?: string;
  };
  if (!j.txHash) return null;
  return { txHash: j.txHash, amountEth: j.amountEth ?? 0, to: j.to ?? "" };
}
