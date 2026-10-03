/**
 * Bridge ledger evidence — Merkle root over chronoloan micro-draw receipts,
 * bound to stateSig + EXCAL CREATE2 + bridge-137 attestation + destination.
 *
 * Proof-ledger evidence only. Does NOT mint L1 wei.
 */
import { keccak256, concatHex, stringToHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import { SKYNT_SOURCE_WALLET } from "../zkStarknetClaim";
import type { ChronoloanDrawReceipt } from "./chronoloanDraw";
import { bridge137AttestationHash, type Bridge137As } from "./bridge137";

export const BRIDGE_LEDGER_EVIDENCE_PATH = "/treasure/bridge-ledger-evidence.json";

export type BridgeLedgerLeaf = {
  index: number;
  receiptId: string;
  amountWei: string;
  leaf: Hex;
};

export type BridgeLedgerEvidence = {
  kind: "bridge-ledger-evidence";
  version: "1.0.0";
  updatedAt: string;
  utcDay: string;
  mode: "micro";
  as: Bridge137As;
  destination: string;
  drawCount: number;
  totalDrawnWei: string;
  totalDrawnEth: number;
  dailyCeilingEth: number;
  collateralEth: typeof CANONICAL_BOOTY_ETH;
  ltvBps: number;
  merkleRoot: Hex;
  leavesSample: BridgeLedgerLeaf[];
  leafHashAll: Hex;
  binding: {
    stateSig: typeof UNIFIED_STATE_SIG;
    skyntSource: typeof SKYNT_SOURCE_WALLET;
    excalCreate2: typeof EXCAL_CREATE2_PREDICTED;
    excalHasCode: boolean;
    bridge137Attestation: Hex;
  };
  evidenceHash: Hex;
  honesty: {
    proofLedgerNotL1Wei: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export function receiptLeaf(r: ChronoloanDrawReceipt): Hex {
  return keccak256(
    stringToHex(`${r.id}|${r.utcDay}|${r.mode}|${r.drawIndexToday}|${r.amountWei}|${r.foldDigestHex}`),
  );
}

export function merkleRoot(leaves: Hex[]): Hex {
  if (leaves.length === 0) return keccak256(stringToHex("empty"));
  let layer = [...leaves];
  while (layer.length > 1) {
    const next: Hex[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      const a = layer[i];
      const b = layer[i + 1] ?? layer[i];
      next.push(keccak256(concatHex([a, b])));
    }
    layer = next;
  }
  return layer[0];
}

export function buildBridgeLedgerEvidence(input: {
  receipts: ChronoloanDrawReceipt[];
  utcDay: string;
  as: Bridge137As;
  destination: string;
  excalHasCode: boolean;
  dailyCeilingEth: number;
}): BridgeLedgerEvidence {
  const micro = input.receipts
    .filter((r) => r.utcDay === input.utcDay && r.mode === "micro")
    .sort((a, b) => a.drawIndexToday - b.drawIndexToday);

  const leaves = micro.map((r, i) => ({
    index: i,
    receiptId: r.id,
    amountWei: r.amountWei,
    leaf: receiptLeaf(r),
  }));
  const root = merkleRoot(leaves.map((l) => l.leaf));
  const totalWei = micro.reduce((s, r) => s + BigInt(r.amountWei), 0n);
  const totalEth = Number(totalWei) / 1e18;
  const ltvBps = Math.round((totalEth / CANONICAL_BOOTY_ETH) * 10_000);
  const bridgeAttest = bridge137AttestationHash(input.as, input.destination);

  const evidenceHash = keccak256(
    concatHex([
      root,
      bridgeAttest,
      UNIFIED_STATE_SIG as Hex,
      stringToHex(`${EXCAL_CREATE2_PREDICTED}|${input.destination}|${micro.length}|${totalWei}`),
    ]),
  );

  return {
    kind: "bridge-ledger-evidence",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    utcDay: input.utcDay,
    mode: "micro",
    as: input.as,
    destination: input.destination,
    drawCount: micro.length,
    totalDrawnWei: totalWei.toString(),
    totalDrawnEth: totalEth,
    dailyCeilingEth: input.dailyCeilingEth,
    collateralEth: CANONICAL_BOOTY_ETH,
    ltvBps,
    merkleRoot: root,
    leavesSample: [...leaves.slice(0, 3), ...leaves.slice(-2)],
    leafHashAll: keccak256(concatHex(leaves.map((l) => l.leaf))),
    binding: {
      stateSig: UNIFIED_STATE_SIG,
      skyntSource: SKYNT_SOURCE_WALLET,
      excalCreate2: EXCAL_CREATE2_PREDICTED,
      excalHasCode: input.excalHasCode,
      bridge137Attestation: bridgeAttest,
    },
    evidenceHash,
    honesty: {
      proofLedgerNotL1Wei: true,
      doesNotMint137Eth: true,
      note: `${micro.length} micro-draws (${totalEth.toFixed(6)} ETH proof-ledger) Merkle-bound to stateSig + EXCAL. No L1 wei moved.`,
    },
  };
}
