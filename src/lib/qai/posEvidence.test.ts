import { describe, expect, it } from "vitest";
import {
  buildPosAttestationHash,
  buildPosEvidence,
  predictBeaconSlot,
  predictExecutionBlock,
  posEvidenceTraceLines,
} from "./posEvidence";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import type { TetraChainView } from "../tetraPow";

const mockTetra: TetraChainView = {
  kind: "tetra-pow",
  version: "1.0.0",
  chain: "EXCAL Tetra-PoW",
  tick: "EXCAL",
  bits: 12,
  reward: 50,
  predictedL1: EXCAL_CREATE2_PREDICTED,
  genesis: {
    height: 0,
    prevHash: "0".repeat(64),
    timestamp: 1,
    bits: 12,
    nonce: 0,
    miner: "gen",
    reward: 50,
    tick: "EXCAL",
    quantumRoot: "abc",
    nodes: [],
    hash: "00007071422e740a33bdf4dccf8e00f15851940a363afad8ff384bfc2a205347",
  },
  tip: {
    height: 1,
    prevHash: "00007071422e740a33bdf4dccf8e00f15851940a363afad8ff384bfc2a205347",
    timestamp: 2,
    bits: 12,
    nonce: 1,
    miner: "cpu",
    reward: 50,
    tick: "EXCAL",
    quantumRoot: "def",
    nodes: [
      {
        id: "excal",
        chain: "excal-tetra",
        chainId: "tetra",
        anchor: EXCAL_CREATE2_PREDICTED,
        state: "SILENCE",
        hexagram: "Pushing Upward",
        harmony: 0.53,
      },
    ],
    hash: "000df8343b0990ac36e363528bf53c784f053d54bbf00a6d7ca629dc822d87d1",
  },
  height: 1,
  supply: 100,
  nodes: [],
  satoshi: {
    address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    txid: "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b",
    times: "The Times",
    neverSweep: true,
    caduceusState: "ECHO",
    caduceusHexagram: "Approach",
    note: "never sweep",
    notBtcPeg: "not btc",
  },
  honesty: {
    cpuMineable: true,
    ledgerExcalNotL1: true,
    p2pIsOriginGossip: true,
    doesNotMint137Eth: true,
    excalNotBtc: true,
    cannotSweepGenesis: true,
    notOneToOneBtc: true,
    note: "test",
  },
};

describe("posEvidence", () => {
  it("builds deterministic attestation hash from tip + CREATE2 + stateSig", () => {
    const h1 = buildPosAttestationHash({
      tipHash: mockTetra.tip.hash,
      predictedL1: EXCAL_CREATE2_PREDICTED,
      stateSig: UNIFIED_STATE_SIG,
    });
    const h2 = buildPosAttestationHash({
      tipHash: mockTetra.tip.hash,
      predictedL1: EXCAL_CREATE2_PREDICTED,
      stateSig: UNIFIED_STATE_SIG,
    });
    expect(h1).toMatch(/^0x[a-f0-9]{64}$/);
    expect(h1).toBe(h2);
  });

  it("predicts beacon slot and execution block from tip hash", () => {
    const slot = predictBeaconSlot(mockTetra.tip.hash, 21_000_000);
    const block = predictExecutionBlock(mockTetra.tip.hash, 21_000_000);
    expect(slot).toBeGreaterThan(21_000_000);
    expect(block).toBeGreaterThan(21_000_000);
    expect(slot - 21_000_000).toBeLessThan(8192);
    expect(block - 21_000_000).toBeLessThan(1024);
  });

  it("cross-references tip → CREATE2 → 137 ETH with honest fail-closed verdict", () => {
    const evidence = buildPosEvidence({
      tetra: mockTetra,
      provenance: { stateSig: UNIFIED_STATE_SIG, verdict: "PROOF-LOCKED" },
      probe: {
        liveExecutionBlock: 21_000_000,
        predictedHasCode: false,
        predictedWei: 0n,
        operatorWei: 0n,
        operatorAddress: "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6",
      },
    });

    expect(evidence.verdict).toBe("EVIDENCE_ONLY");
    expect(evidence.booty137.spendableOnL1).toBe(false);
    expect(evidence.posMine.blockProposed).toBe(false);
    expect(evidence.posMine.attestationBroadcast).toBe(false);
    expect(evidence.crossReference.excalNodeMatchesCreate2).toBe(true);
    expect(evidence.honesty.doesNotMint137Eth).toBe(true);
    expect(evidence.posMine.blockers.some((b) => b.includes("137"))).toBe(true);
  });

  it("emits chipset trace lines without claiming PoS mine success", () => {
    const evidence = buildPosEvidence({
      tetra: mockTetra,
      provenance: { stateSig: UNIFIED_STATE_SIG, verdict: "PROOF-LOCKED" },
      probe: {
        liveExecutionBlock: 21_000_000,
        predictedHasCode: false,
        predictedWei: 0n,
        operatorWei: 0n,
        operatorAddress: null,
      },
    });
    const lines = posEvidenceTraceLines(evidence);
    expect(lines.join("\n")).toMatch(/NOT spendable L1/);
    expect(lines.join("\n")).toMatch(/PoS mined:\s+no/);
  });
});
