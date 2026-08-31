/**
 * Founder Bootstrap Card — personalized mainnet seed instructions for Travis D Jones.
 * Public metadata only: operator address, attestation hash, deposit URIs. No private keys.
 */

import { keccak256, stringToBytes, type Hex } from "viem";
import { LEGAL_ENTITY } from "./globalStandardsRegistry";
import { SOLANA_DERIVED_EVM } from "./liveMainnetLedger";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { MIN_OPERATOR_GAS_WEI } from "./chronoloanMainnet";
import { weiToEth } from "./engineSelfFund";
import { ETH_USD_ORACLE } from "./pirateTreasureFunding";

export const FOUNDER_BOOTSTRAP_PATH = "/treasure/founder-bootstrap.json";
export const FOUNDER_BOOTSTRAP_ROUTE = "/founder-bootstrap";

export const FOUNDER_OPERATOR = SOLANA_DERIVED_EVM;
export const FOUNDER_VAULT = TREASURE_VAULT;
export const FOUNDER_EMAIL = "sphinxqasi@gmail.com";
export const FOUNDER_NAME = LEGAL_ENTITY.founder;

/** Recommended L1 seed for full Chronoloan + Aetherion bridge deploy. */
export const RECOMMENDED_SEED_ETH = 0.01;
export const RECOMMENDED_SEED_WEI = 10_000_000_000_000_000n;

export const FOUNDER_BOOTSTRAP_COMMAND =
  "CHRONOLOAN_LIVE=1 CHRONOLOAN_BOOTSTRAP=1 npm run chronoloan:mainnet";

export type FounderDepositTarget = {
  role: "operator" | "vault";
  label: string;
  address: string;
  chain: "ethereum-mainnet";
  minEth: number;
  recommendedEth: number;
  minWei: string;
  recommendedWei: string;
  purpose: string;
  ethereumUri: string;
  qrDataUri: string;
};

export type FounderAttestation = {
  founder: string;
  founderEmail: string;
  operatorAddress: string;
  vaultAddress: string;
  chronoloanBinding: string;
  attestationRoot: Hex;
  note: string;
};

export type FounderBootstrapCard = {
  kind: "founder-bootstrap";
  version: "1.0.0";
  updatedAt: string;
  personalizedFor: string;
  verdict: "SEED_NEEDED" | "READY" | "FAIL_CLOSED";
  honestSummary: string;
  attestation: FounderAttestation;
  deposits: FounderDepositTarget[];
  afterSeedCommand: string;
  envAudit: {
    treasureBridgePrivateKey: "present" | "absent";
    solanaKeypairDerived: boolean;
    signerMatchesVault: boolean;
  };
  operatorBalance: {
    l1Eth: number;
    l1Wei: string;
    seedNeededEth: number;
    seedNeededWei: string;
  };
  crossRefs: {
    chronoloan: "/treasure/chronoloan-mainnet.json";
    mainnetLiveRun: "/treasure/mainnet-live-run.json";
    windfall: "/windfall";
    bridge: "/bridge";
  };
  honesty: {
    noFakeTxs: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export function founderAttestationRoot(input: {
  founder: string;
  founderEmail: string;
  operatorAddress: string;
  vaultAddress: string;
}): Hex {
  const payload = [
    "founder-bootstrap-v1",
    input.founder,
    input.founderEmail,
    input.operatorAddress.toLowerCase(),
    input.vaultAddress.toLowerCase(),
    "chronoloan-cal",
  ].join("|");
  return keccak256(stringToBytes(payload));
}

export function ethereumDepositUri(address: string, eth?: number): string {
  if (eth != null && eth > 0) {
    return `ethereum:${address}?value=${eth * 1e18}`;
  }
  return `ethereum:${address}`;
}

export function qrImageUrl(data: string, size = 220): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}

export function buildFounderBootstrapCard(input: {
  operatorL1Wei: bigint;
  signerPresent: boolean;
  signerIsVault: boolean;
  treasureKeyPresent: boolean;
  updatedAt?: string;
}): FounderBootstrapCard {
  const minEth = weiToEth(MIN_OPERATOR_GAS_WEI);
  const seedNeededWei =
    input.operatorL1Wei >= MIN_OPERATOR_GAS_WEI ? 0n : MIN_OPERATOR_GAS_WEI - input.operatorL1Wei;
  const seedNeededEth = weiToEth(seedNeededWei);
  const operatorEth = weiToEth(input.operatorL1Wei);

  const attestationRoot = founderAttestationRoot({
    founder: FOUNDER_NAME,
    founderEmail: FOUNDER_EMAIL,
    operatorAddress: FOUNDER_OPERATOR,
    vaultAddress: FOUNDER_VAULT,
  });

  const operatorUri = ethereumDepositUri(FOUNDER_OPERATOR, RECOMMENDED_SEED_ETH);

  const verdict: FounderBootstrapCard["verdict"] =
    input.operatorL1Wei >= RECOMMENDED_SEED_WEI
      ? "READY"
      : input.operatorL1Wei >= MIN_OPERATOR_GAS_WEI
        ? "READY"
        : "SEED_NEEDED";

  const honestSummary =
    input.operatorL1Wei === 0n
      ? `Operator ${FOUNDER_OPERATOR.slice(0, 6)}…${FOUNDER_OPERATOR.slice(-4)} has 0 ETH on L1. Send ≥${RECOMMENDED_SEED_ETH} ETH to fund Chronoloan + bridge deploy on your behalf. No fake txs.`
      : input.operatorL1Wei < MIN_OPERATOR_GAS_WEI
        ? `Operator short ${seedNeededEth.toFixed(6)} ETH — need ≥${minEth.toFixed(6)} ETH minimum seed.`
        : `Operator has ${operatorEth.toFixed(6)} ETH — run live Chronoloan when ready.`;

  return {
    kind: "founder-bootstrap",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    personalizedFor: `${FOUNDER_NAME} · AETHERION QAI founder`,
    verdict,
    honestSummary,
    attestation: {
      founder: FOUNDER_NAME,
      founderEmail: FOUNDER_EMAIL,
      operatorAddress: FOUNDER_OPERATOR,
      vaultAddress: FOUNDER_VAULT,
      chronoloanBinding: "Chronoloan Attestation Loop → Aetherion bridge deploy",
      attestationRoot,
      note: "Public attestation binds founder identity to operator EVM address and CAL pipeline. No private keys in artifact.",
    },
    deposits: [
      {
        role: "operator",
        label: "Send ETH to me (operator)",
        address: FOUNDER_OPERATOR,
        chain: "ethereum-mainnet",
        minEth,
        recommendedEth: RECOMMENDED_SEED_ETH,
        minWei: MIN_OPERATOR_GAS_WEI.toString(),
        recommendedWei: RECOMMENDED_SEED_WEI.toString(),
        purpose: "L1 gas for Chronoloan bootstrap, vacuum sweeps, and Aetherion bridge CREATE2",
        ethereumUri: operatorUri,
        qrDataUri: qrImageUrl(operatorUri),
      },
      {
        role: "vault",
        label: "Treasure vault (recovery target — do NOT fund for gas)",
        address: FOUNDER_VAULT,
        chain: "ethereum-mainnet",
        minEth: 0,
        recommendedEth: 0,
        minWei: "0",
        recommendedWei: "0",
        purpose: "zkSync/L1 recovery destination — requires TREASURE_BRIDGE_PRIVATE_KEY to sign withdraws",
        ethereumUri: ethereumDepositUri(FOUNDER_VAULT),
        qrDataUri: qrImageUrl(ethereumDepositUri(FOUNDER_VAULT)),
      },
    ],
    afterSeedCommand: FOUNDER_BOOTSTRAP_COMMAND,
    envAudit: {
      treasureBridgePrivateKey: input.treasureKeyPresent ? "present" : "absent",
      solanaKeypairDerived: input.signerPresent && !input.treasureKeyPresent,
      signerMatchesVault: input.signerIsVault,
    },
    operatorBalance: {
      l1Eth: operatorEth,
      l1Wei: input.operatorL1Wei.toString(),
      seedNeededEth,
      seedNeededWei: seedNeededWei.toString(),
    },
    crossRefs: {
      chronoloan: "/treasure/chronoloan-mainnet.json",
      mainnetLiveRun: "/treasure/mainnet-live-run.json",
      windfall: "/windfall",
      bridge: "/bridge",
    },
    honesty: {
      noFakeTxs: true,
      doesNotMint137Eth: true,
      note: `137 ETH proof-ledger excluded. ~$${(RECOMMENDED_SEED_ETH * ETH_USD_ORACLE).toFixed(0)} seed gas unlocks live deploy — not collateral.`,
    },
  };
}

export function serializeFounderBootstrapCard(card: FounderBootstrapCard): string {
  return `${JSON.stringify(card, null, 2)}\n`;
}
