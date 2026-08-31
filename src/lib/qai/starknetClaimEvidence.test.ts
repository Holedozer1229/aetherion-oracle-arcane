import { describe, expect, it } from "vitest";
import starkRaw from "../../../public/treasure/stark-bridge-claim-1814332222_88b0.json";
import {
  buildCaduceusSealHash,
  buildClaimPreconditions,
  buildStarknetClaimEvidence,
  deriveStarknetClaimVerdict,
  starknetClaimEvidenceTraceLines,
} from "./starknetClaimEvidence";
import { buildSpendabilityPlaybook } from "./spendabilityPlaybook";
import { buildPosEvidence } from "./posEvidence";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";
import { buildZkStarknetMainnetClaim, type StarkBridgeClaimInput } from "../zkStarknetClaim";
import type { TetraChainView } from "../tetraPow";

const stark = starkRaw as StarkBridgeClaimInput;
const zkClaim = buildZkStarknetMainnetClaim(stark, { signature: stark.stateSig });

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

const baseProbe = {
  vaultL1Wei: 4_799_693_119_737n,
  vaultZkWei: 6_664_630_444_351_097n,
  operatorL1Wei: 0n,
  skyntPortfolioL1Wei: 155_757_356_182_537n,
  create2HasCode: false,
  create2Wei: 0n,
};

describe("starknetClaimEvidence", () => {
  it("builds deterministic Caduceus seal hash", () => {
    const h1 = buildCaduceusSealHash({
      posAttestationHash: `0x${"ab".repeat(32)}`,
      stateSig: UNIFIED_STATE_SIG,
      lockCommitment: stark.lock.commitment,
    });
    const h2 = buildCaduceusSealHash({
      posAttestationHash: `0x${"ab".repeat(32)}`,
      stateSig: UNIFIED_STATE_SIG,
      lockCommitment: stark.lock.commitment,
    });
    expect(h1).toMatch(/^0x[a-f0-9]{64}$/);
    expect(h1).toBe(h2);
  });

  it("derives EVIDENCE_ONLY when proofs valid but vault is EOA", () => {
    const posEvidence = buildPosEvidence({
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
    const spendability = buildSpendabilityPlaybook({
      ...baseProbe,
      provenance: { stateSig: UNIFIED_STATE_SIG, verdict: "PROOF-LOCKED", onChainL1TxFound: 0 },
      tetra: {
        tipHash: mockTetra.tip.hash,
        predictedL1: EXCAL_CREATE2_PREDICTED,
        excalNodeMatchesCreate2: true,
      },
    });

    const evidence = buildStarknetClaimEvidence({
      posEvidence,
      spendability,
      provenance: {
        stateSig: UNIFIED_STATE_SIG,
        verdict: "PROOF-LOCKED",
        onChainL1TxFound: 0,
        links: [{ id: "test" }],
      },
      starkBridge: stark,
      zkClaim,
      probe: {
        vaultHasCode: false,
        vaultIsEoa: true,
        vaultBalanceEth: 0.000005,
        vaultZkBalanceEth: 0.006665,
        operatorFunded: false,
        create2HasCode: false,
        create2Wei: 0n,
      },
      tetra: { tipHash: mockTetra.tip.hash, predictedL1: EXCAL_CREATE2_PREDICTED },
    });

    expect(evidence.verdict).toBe("EVIDENCE_ONLY");
    expect(evidence.starkClaim.vaultIsEoa).toBe(true);
    expect(evidence.starkClaim.starkProofValid).toBe(true);
    expect(evidence.honesty.doesNotMint137Eth).toBe(true);
    expect(evidence.honesty.notSpendableL1Eth).toBe(true);
    expect(evidence.spendabilityCrossRef.pathSummary.total).toBe(11);
  });

  it("lists claim preconditions with stark-bridge spendability cross-ref", () => {
    const preconds = buildClaimPreconditions({
      posEvidence: null,
      spendability: null,
      provenance: { stateSig: UNIFIED_STATE_SIG, verdict: "PROOF-LOCKED" },
      starkBridge: stark,
      zkClaim,
      probe: {
        vaultHasCode: false,
        vaultIsEoa: true,
        vaultBalanceEth: 0,
        vaultZkBalanceEth: 0,
        operatorFunded: false,
        create2HasCode: false,
        create2Wei: 0n,
      },
    });
    const vaultPrecond = preconds.find((p) => p.id === "vault-is-contract");
    expect(vaultPrecond?.met).toBe(false);
    expect(vaultPrecond?.spendabilityPathId).toBe("stark-bridge-claim");
    const genesisPrecond = preconds.find((p) => p.id === "no-genesis-sweep");
    expect(genesisPrecond?.met).toBe(true);
  });

  it("never returns CLAIMABLE without all required preconditions", () => {
    const preconds = buildClaimPreconditions({
      posEvidence: null,
      spendability: null,
      provenance: { stateSig: UNIFIED_STATE_SIG, verdict: "PROOF-LOCKED" },
      starkBridge: stark,
      zkClaim,
      probe: {
        vaultHasCode: false,
        vaultIsEoa: true,
        vaultBalanceEth: 0,
        vaultZkBalanceEth: 0,
        operatorFunded: false,
        create2HasCode: false,
        create2Wei: 0n,
        simulationPassed: false,
      },
    });
    expect(deriveStarknetClaimVerdict(preconds, null)).not.toBe("CLAIMABLE");
  });

  it("emits trace lines without fake claim success", () => {
    const evidence = buildStarknetClaimEvidence({
      posEvidence: null,
      spendability: buildSpendabilityPlaybook(baseProbe),
      provenance: { stateSig: UNIFIED_STATE_SIG, verdict: "PROOF-LOCKED" },
      starkBridge: stark,
      zkClaim,
      probe: {
        vaultHasCode: false,
        vaultIsEoa: true,
        vaultBalanceEth: 0,
        vaultZkBalanceEth: 0,
        operatorFunded: false,
        create2HasCode: false,
        create2Wei: 0n,
      },
    });
    const text = starknetClaimEvidenceTraceLines(evidence).join("\n");
    expect(text).toMatch(/STARKNET CLAIM EVIDENCE/);
    expect(text).not.toMatch(/CLAIM SUCCESS/i);
    expect(text).toMatch(/EOA=true/);
  });
});
