/**
 * Genesis loan — two self-fund mechanisms sealed by BIP-322 + BIP-173.
 *
 * A. AttestationCreditLoan — ledger EXCAL / Tetra credit from attestation
 *    structure (not UTXOs, not BTC).
 * B. SelfFundGasFacility — ops line against vacuum leftover stock only.
 *
 * Neither sweeps 1A1zP1…, invents L1 balances, nor pegs EXCAL 1:1 to BTC.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { TETRA_TICK, EXCAL_NOT_BTC, SATOSHI_NEVER_SWEEP } from "./tetraPow";
import { LAST_VACUUM_NET_WEI, engineSelfFundPerDay, parseWei, type EngineSelfFund } from "./engineSelfFund";
import {
  bip322BundleReady,
  buildGenesisBip322Bundle,
  type Bip322GenesisAttest,
} from "./bip322GenesisAttest";
import {
  buildBip173GenesisCostume,
  type Bip173GenesisCostume,
} from "./bip173Bech32Costume";
import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";

export const GENESIS_LOAN_PATH = "/treasure/genesis-loan-status.json";
export const GENESIS_LOAN_PAGE = "/genesis-loan";

/** Policy cap for attestation credit — ledger EXCAL units, not BTC. */
export const ATTESTATION_CREDIT_CAP_EXCAL = 50;

export const GENESIS_LOAN_HONESTY =
  "Genesis loan mechanisms are sealed by BIP-322 attestation + BIP-173 costumes. Collateral is never the genesis UTXO. EXCAL is not 1-to-1 BTC. 137 ETH remains proof-ledger only. Caduceus stays on-origin.";

export type AttestationCreditLoan = {
  id: "attestation-credit";
  label: "Attestation Credit Loan";
  status: "open" | "blocked";
  collateral: "bip322-attestation-bundle";
  creditUnit: typeof TETRA_TICK;
  creditCap: number;
  creditAvailable: number;
  advanceReady: boolean;
  bip322Seal: string;
  messageHashKeccak: string;
  honesty: {
    neverSweepGenesis: true;
    collateralIsAttestationNotUtxo: true;
    excalNotBtc: true;
    doesNotMint137Eth: true;
  };
  note: string;
};

export type SelfFundGasFacility = {
  id: "self-fund-gas";
  label: "Self-Fund Gas Facility";
  status: "open" | "blocked" | "empty-after-sweep";
  collateral: "vacuum-leftover-stock";
  pileWei: string;
  transfersFunded: number;
  claimsFunded: number;
  deploysFunded: number;
  memorialGuest: {
    genesisAddress: string;
    bip322Seal: string;
    bip173Costume: string;
    beneficiaryExcluded: true;
  };
  honesty: {
    stockNotWage: true;
    usdPerDayAfterSweep: 0;
    requiresVaultKeyOrL1Gas: true;
    neverPaysGenesis: true;
    doesNotInvent137Eth: true;
  };
  note: string;
};

export type GenesisLoanStatus = {
  kind: "genesis-loan";
  version: "1.0.0";
  updatedAt: string;
  selfFunding: true;
  bip322: Bip322GenesisAttest;
  bip173: Bip173GenesisCostume;
  mechanisms: [AttestationCreditLoan, SelfFundGasFacility];
  verdict: "READY" | "FAIL_CLOSED";
  blockers: string[];
  next: string[];
  honesty: {
    neverSweepGenesis: true;
    excalNotBtc: true;
    ghostGalleonEth: number;
    note: typeof GENESIS_LOAN_HONESTY;
  };
  seal: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function buildAttestationCredit(bip322: Bip322GenesisAttest): AttestationCreditLoan {
  const ready = bip322BundleReady(bip322);
  return {
    id: "attestation-credit",
    label: "Attestation Credit Loan",
    status: ready ? "open" : "blocked",
    collateral: "bip322-attestation-bundle",
    creditUnit: TETRA_TICK,
    creditCap: ATTESTATION_CREDIT_CAP_EXCAL,
    creditAvailable: ready ? ATTESTATION_CREDIT_CAP_EXCAL : 0,
    advanceReady: ready,
    bip322Seal: bip322.seal,
    messageHashKeccak: bip322.messageHashKeccak,
    honesty: {
      neverSweepGenesis: true,
      collateralIsAttestationNotUtxo: true,
      excalNotBtc: true,
      doesNotMint137Eth: true,
    },
    note: ready
      ? `Advance up to ${ATTESTATION_CREDIT_CAP_EXCAL} ledger ${TETRA_TICK} against the sealed BIP-322 bundle. ${EXCAL_NOT_BTC} ${SATOSHI_NEVER_SWEEP}`
      : "BIP-322 structure not conformant — attestation credit blocked.",
  };
}

function buildGasFacility(
  fund: EngineSelfFund,
  bip322: Bip322GenesisAttest,
  bip173: Bip173GenesisCostume,
): SelfFundGasFacility {
  const pile = parseWei(fund.pileWei);
  const transfers = fund.scale.transfersFunded;
  const empty = pile <= 0n;
  const open = !empty && (transfers > 0 || fund.scale.claimsFunded > 0 || fund.scale.deploysFunded > 0);
  const costume =
    bip173.addresses.find((a) => a.role === "genesis-uncompressed-costume")?.address ??
    bip173.addresses[0]?.address ??
    "";

  return {
    id: "self-fund-gas",
    label: "Self-Fund Gas Facility",
    status: empty ? "empty-after-sweep" : open ? "open" : "blocked",
    collateral: "vacuum-leftover-stock",
    pileWei: fund.pileWei,
    transfersFunded: transfers,
    claimsFunded: fund.scale.claimsFunded,
    deploysFunded: fund.scale.deploysFunded,
    memorialGuest: {
      genesisAddress: bip322.address,
      bip322Seal: bip322.seal,
      bip173Costume: costume,
      beneficiaryExcluded: true,
    },
    honesty: {
      stockNotWage: true,
      usdPerDayAfterSweep: 0,
      requiresVaultKeyOrL1Gas: true,
      neverPaysGenesis: true,
      doesNotInvent137Eth: true,
    },
    note: empty
      ? "Leftover well empty — facility draws $0/day until new leftover arrives."
      : `Line covers ~${transfers} L1 transfers / ${fund.scale.claimsFunded} claims / ${fund.scale.deploysFunded} deploys from stock ${fund.pileEth.toFixed(6)} ETH. Genesis is memorial guest only — never a beneficiary.`,
  };
}

export function composeGenesisLoan(input?: {
  updatedAt?: string;
  netWei?: string;
  dryRunCycles?: number;
}): GenesisLoanStatus {
  const updatedAt = input?.updatedAt ?? new Date().toISOString();
  const bip322 = buildGenesisBip322Bundle(updatedAt);
  const bip173 = buildBip173GenesisCostume(updatedAt);
  const fund = engineSelfFundPerDay({
    netWei: input?.netWei ?? LAST_VACUUM_NET_WEI,
    dryRunCycles: input?.dryRunCycles ?? 1,
    updatedAt,
    gasSource: "fallback",
  });

  const attestation = buildAttestationCredit(bip322);
  const gas = buildGasFacility(fund, bip322, bip173);
  const mechanisms: [AttestationCreditLoan, SelfFundGasFacility] = [attestation, gas];

  const blockers: string[] = [];
  if (attestation.status === "blocked") blockers.push("Attestation credit blocked — BIP-322 not conformant.");
  if (gas.status === "blocked") blockers.push("Gas facility blocked — leftover stock cannot fund ops.");
  if (gas.status === "empty-after-sweep") blockers.push("Gas facility empty after sweep — need new leftover.");
  if (!bip173.genesisHash160MatchesPosted) {
    blockers.push("BIP-173 genesis hash160 mismatch vs posted GENESIS_HASH160.");
  }
  blockers.push(
    `${CANONICAL_BOOTY_ETH} ETH is SKYNT / proof-ledger only — not spendable L1 for loan draws.`,
  );
  blockers.push("Operator L1 gas + vault key still required to broadcast any real self-fund transfer.");

  const openCount = mechanisms.filter((m) => m.status === "open").length;
  // READY when at least attestation credit is open (structure-valid); gas may still need vault.
  const verdict: GenesisLoanStatus["verdict"] =
    attestation.status === "open" ? "READY" : "FAIL_CLOSED";

  const sealPayload = JSON.stringify({
    kind: "genesis-loan",
    bip322: bip322.seal,
    bip173: bip173.seal,
    attestation: attestation.creditAvailable,
    gasPile: gas.pileWei,
    openCount,
  });

  return {
    kind: "genesis-loan",
    version: "1.0.0",
    updatedAt,
    selfFunding: true,
    bip322,
    bip173,
    mechanisms,
    verdict,
    blockers,
    next: [
      "npm run self-fund:genesis-loan",
      "Review /treasure/genesis-loan-status.json",
      "Attestation credit advances ledger EXCAL only — never BTC",
      "Gas facility draws require vault key + operator L1 gas (FAIL_CLOSED without them)",
      "Never sweep 1A1zP1… — coinbase unspendable by consensus",
    ],
    honesty: {
      neverSweepGenesis: true,
      excalNotBtc: true,
      ghostGalleonEth: CANONICAL_BOOTY_ETH,
      note: GENESIS_LOAN_HONESTY,
    },
    seal: toHex(sha256(new TextEncoder().encode(sealPayload))),
  };
}

export function summarizeGenesisLoan(status: GenesisLoanStatus): string {
  const [a, b] = status.mechanisms;
  return [
    `Genesis loan · verdict ${status.verdict} · seal ${status.seal.slice(0, 16)}…`,
    `BIP-322 ${status.bip322.eip2.conformant ? "conformant" : "blocked"} · seal ${status.bip322.seal.slice(0, 12)}`,
    `BIP-173 costumes ${status.bip173.addresses.length} · genesis match ${status.bip173.genesisHash160MatchesPosted}`,
    `① ${a.label}: ${a.status} · ${a.creditAvailable}/${a.creditCap} ${a.creditUnit}`,
    `② ${b.label}: ${b.status} · pile ${b.pileWei} wei · transfers ${b.transfersFunded}`,
    status.honesty.note,
  ].join("\n");
}
