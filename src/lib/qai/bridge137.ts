/**
 * Bridge 137.190325 ETH proof-ledger — honest rails by representation (`as`).
 *
 * Does NOT mint L1 wei. Records intent + verifies which rails are live.
 */
import { keccak256, stringToHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import { SKYNT_SOURCE_WALLET } from "../zkStarknetClaim";
import { L1_WETH, L2_WETH } from "../eipUruuBridgeClaim";

export const BRIDGE_137_PATH = "/treasure/bridge-137.json";

export type Bridge137As = "proof" | "weth" | "stark" | "chronoloan" | "gas";

export type Bridge137Rail = {
  id: Bridge137As;
  label: string;
  live: boolean;
  detail: string;
};

export type Bridge137Artifact = {
  kind: "bridge-137";
  version: "1.0.0";
  updatedAt: string;
  as: Bridge137As;
  amountEth: typeof CANONICAL_BOOTY_ETH;
  amountWei: string;
  classification: "proof_ledger_only";
  stateSig: typeof UNIFIED_STATE_SIG;
  skyntSource: typeof SKYNT_SOURCE_WALLET;
  vault: typeof TREASURE_VAULT;
  excalCreate2: typeof EXCAL_CREATE2_PREDICTED;
  excalHasCode: boolean;
  destination: string;
  attestationHash: Hex;
  rails: Bridge137Rail[];
  blockers: string[];
  broadcast: "FAIL_CLOSED" | "EVIDENCE_ONLY";
  txHash: string | null;
  honesty: {
    doesNotMint137Eth: true;
    proofLedgerNotL1Wei: true;
    note: string;
  };
};

const RAILS: Record<Bridge137As, Omit<Bridge137Rail, "id">> = {
  proof: {
    label: "Proof-ledger receipt",
    live: true,
    detail: "stateSig + booty-manifest attestation only — no L1 transfer",
  },
  weth: {
    label: "137 ETH as WETH (intent)",
    live: false,
    detail: "WETH wrap is live for signer balance only; 137 ETH is not in any keyed wallet",
  },
  stark: {
    label: "Stark / zkSync bridge claim",
    live: false,
    detail: "claimStarkProof requires bridge contract holding 137 ETH on L1 — vault ≈ dust",
  },
  chronoloan: {
    label: "Chronoloan proof credit",
    live: true,
    detail: "Daily draws in proof-ledger units — not L1 wei until external release",
  },
  gas: {
    label: "137 ETH as gas",
    live: false,
    detail: "Gas requires real L1 ETH; canonical booty is not spendable gas",
  },
};

export function bridge137AttestationHash(as: Bridge137As, destination: string): Hex {
  return keccak256(
    stringToHex(
      `bridge-137:v1:${as}:${CANONICAL_BOOTY_ETH}:${UNIFIED_STATE_SIG}:${destination}:${EXCAL_CREATE2_PREDICTED}`,
    ),
  );
}

export function buildBridge137Artifact(input: {
  as: Bridge137As;
  excalHasCode: boolean;
  destination?: string;
  vaultL1Wei?: bigint;
  exportL1Wei?: bigint;
  txHash?: string | null;
}): Bridge137Artifact {
  const as = input.as;
  const destination = input.destination ?? TREASURE_VAULT;
  const blockers: string[] = [];
  const rails: Bridge137Rail[] = (Object.keys(RAILS) as Bridge137As[]).map((id) => ({
    id,
    ...RAILS[id],
  }));

  if (as === "weth") {
    rails.find((r) => r.id === "weth")!.live = true;
    rails.find((r) => r.id === "weth")!.detail =
      `L1 WETH ${L1_WETH} + L2 ${L2_WETH} wrap live for keyed ETH only`;
    blockers.push(`${CANONICAL_BOOTY_ETH} ETH is proof-ledger — cannot wrap without L1 deposit`);
    if ((input.exportL1Wei ?? 0n) + (input.vaultL1Wei ?? 0n) === 0n) {
      blockers.push("No spendable L1 ETH on export/vault for micro-wrap");
    }
  }

  if (as === "stark") {
    blockers.push("SkynetBridge 0xa14f85cf… has no L1 code (simulated deploy report)");
    blockers.push(`Vault L1 ~${Number(input.vaultL1Wei ?? 0n) / 1e18} ETH vs ${CANONICAL_BOOTY_ETH} claim`);
  }

  if (as === "gas") {
    blockers.push("137 ETH proof-ledger cannot pay gas — fund operator with real wei");
  }

  if (!input.excalHasCode && as !== "proof") {
    blockers.push("EXCAL CREATE2 was required for EIP-7949 gate — now check excalHasCode");
  }

  const canBroadcast = false;
  return {
    kind: "bridge-137",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    as,
    amountEth: CANONICAL_BOOTY_ETH,
    amountWei: BigInt(Math.floor(CANONICAL_BOOTY_ETH * 1e18)).toString(),
    classification: "proof_ledger_only",
    stateSig: UNIFIED_STATE_SIG,
    skyntSource: SKYNT_SOURCE_WALLET,
    vault: TREASURE_VAULT,
    excalCreate2: EXCAL_CREATE2_PREDICTED,
    excalHasCode: input.excalHasCode,
    destination,
    attestationHash: bridge137AttestationHash(as, destination),
    rails,
    blockers: [...new Set(blockers)],
    broadcast: canBroadcast ? "EVIDENCE_ONLY" : "FAIL_CLOSED",
    txHash: input.txHash ?? null,
    honesty: {
      doesNotMint137Eth: true,
      proofLedgerNotL1Wei: true,
      note:
        as === "weth"
          ? "Bridging 137 as WETH means wrapping real L1 ETH — proof-ledger balance is not wrap input."
          : as === "stark"
            ? "Stark claim artifact exists; L1 release not executed."
            : as === "chronoloan"
              ? "Chronoloan draws allocate proof credit — not bridged wei."
              : as === "gas"
                ? "Use export wallet (~0.0015 ETH) for real gas, not 137 ledger."
                : "Proof receipt only — specify --as weth|stark|chronoloan|gas for rail detail.",
    },
  };
}
