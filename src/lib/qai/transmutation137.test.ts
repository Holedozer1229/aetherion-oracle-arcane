import { describe, expect, it } from "vitest";
import {
  TRANSMUTATION_THEORIES,
  buildChronoloanSeal,
  buildTransmutationPhases,
  computeAttestationBundleRoot,
  computeProofLedgerIouMath,
  composeTransmutation137,
  defaultStarkSnapshot,
  resolveTransmutationVerdict,
  summarizeTransmutation137,
} from "./transmutation137";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { bootyWeiString } from "../bootyInject";

describe("transmutation137 theories", () => {
  it("ranks STARK claim first and Phase III blocked last", () => {
    expect(TRANSMUTATION_THEORIES[0].id).toBe("stark-claim");
    expect(TRANSMUTATION_THEORIES[0].label).toBe("PROVEN");
    const blocked = TRANSMUTATION_THEORIES.find((t) => t.id === "phase-iii-blocked");
    expect(blocked?.label).toBe("BLOCKED");
    expect(blocked?.feasibility).toBe(0);
  });

  it("has 11 theories with unique ranks", () => {
    const ranks = TRANSMUTATION_THEORIES.map((t) => t.rank);
    expect(new Set(ranks).size).toBe(ranks.length);
    expect(ranks).toHaveLength(11);
  });
});

describe("deterministic hashes", () => {
  const lock = "0x15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794";
  const stateSig = "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9";

  it("chronoloan seal is stable", () => {
    const a = buildChronoloanSeal({
      lockCommitment: lock as `0x${string}`,
      stateSig: stateSig as `0x${string}`,
      timestamp: "2026-08-31T00:00:00.000Z",
      treasuryIntent: "test-intent",
    });
    const b = buildChronoloanSeal({
      lockCommitment: lock as `0x${string}`,
      stateSig: stateSig as `0x${string}`,
      timestamp: "2026-08-31T00:00:00.000Z",
      treasuryIntent: "test-intent",
    });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("attestation bundle root is stable", () => {
    const roots = {
      transmutationSeal: "abc123",
      starkStateSig: stateSig as `0x${string}`,
      lockCommitment: lock as `0x${string}`,
      traceRoot: "0x1078273c1d53844dbd884e219317da238da56586c40a55fd504d5b401778ffe4" as `0x${string}`,
      chronoloanSeal: "chrono1",
      retrocausalSeal: "retro1",
      unityDigest: "unity1",
      genesisLoanSeal: "genesis1",
      tetraAttestationRoot: "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`,
    };
    const r1 = computeAttestationBundleRoot(roots);
    const r2 = computeAttestationBundleRoot(roots);
    expect(r1).toBe(r2);
    expect(r1).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("composeTransmutation137 seal is deterministic with fixed timestamp", () => {
    const a = composeTransmutation137({ generatedAt: "2026-08-31T12:00:00.000Z" });
    const b = composeTransmutation137({ generatedAt: "2026-08-31T12:00:00.000Z" });
    expect(a.attestationRoots.transmutationSeal).toBe(b.attestationRoots.transmutationSeal);
    expect(a.attestationRoots.chronoloanSeal).toBe(b.attestationRoots.chronoloanSeal);
    expect(a.attestationRoots.retrocausalSeal).toBe(b.attestationRoots.retrocausalSeal);
  });
});

describe("IOU math", () => {
  it("PLR137 is NOT native ETH and caps at canonical booty", () => {
    const iou = computeProofLedgerIouMath();
    expect(iou.symbol).toBe("PLR137");
    expect(iou.isNativeEth).toBe(false);
    expect(iou.totalSupplyEth).toBe(CANONICAL_BOOTY_ETH);
    expect(iou.backingClaimEth).toBe(CANONICAL_BOOTY_ETH);
    expect(iou.backingRatio).toBe(0);
    expect(iou.disclaimer).toMatch(/NOT native ETH/i);
  });

  it("totalSupplyWei matches booty wei string", () => {
    const iou = computeProofLedgerIouMath();
    expect(iou.totalSupplyWei).toBe(bootyWeiString());
  });
});

describe("phase logic", () => {
  it("phase A pending when bridge not deployed", () => {
    const phases = buildTransmutationPhases({
      bridgeDeployed: false,
      bridgeFunded: false,
      chronoloanReady: true,
      retrocausalReady: true,
    });
    expect(phases.find((p) => p.id === "A")?.status).toBe("pending");
    expect(phases.find((p) => p.id === "B")?.status).toBe("blocked");
    expect(phases.find((p) => p.id === "C")?.status).toBe("blocked");
    expect(phases.find((p) => p.id === "D")?.status).toBe("ready");
    expect(phases.find((p) => p.id === "E")?.status).toBe("blocked");
  });

  it("phase C ready when bridge funded", () => {
    const phases = buildTransmutationPhases({
      bridgeDeployed: true,
      bridgeFunded: true,
      chronoloanReady: true,
      retrocausalReady: true,
    });
    expect(phases.find((p) => p.id === "A")?.status).toBe("complete");
    expect(phases.find((p) => p.id === "B")?.status).toBe("complete");
    expect(phases.find((p) => p.id === "C")?.status).toBe("ready");
    expect(phases.find((p) => p.id === "E")?.status).toBe("complete");
  });

  it("phase D grey audit trail ready when bridge deployed", () => {
    const phases = buildTransmutationPhases({
      bridgeDeployed: true,
      bridgeFunded: false,
      chronoloanReady: true,
      retrocausalReady: true,
    });
    expect(phases.find((p) => p.id === "D")?.status).toBe("ready");
    expect(phases.find((p) => p.id === "D")?.label).toBe("GREY");
  });
});

describe("verdict resolution", () => {
  it("TRANSMUTED_L1 only when claim succeeded", () => {
    expect(
      resolveTransmutationVerdict({
        bridgeDeployed: true,
        bridgeFunded: true,
        claimSucceeded: true,
        iouMinted: false,
        attestationOnly: false,
      }),
    ).toBe("TRANSMUTED_L1");
  });

  it("TRANSMUTED_IOU when IOU minted without L1 claim", () => {
    expect(
      resolveTransmutationVerdict({
        bridgeDeployed: true,
        bridgeFunded: false,
        claimSucceeded: false,
        iouMinted: true,
        attestationOnly: false,
      }),
    ).toBe("TRANSMUTED_IOU");
  });

  it("ATTESTATION_ONLY when bridge deployed but unfunded", () => {
    expect(
      resolveTransmutationVerdict({
        bridgeDeployed: true,
        bridgeFunded: false,
        claimSucceeded: false,
        iouMinted: false,
        attestationOnly: true,
      }),
    ).toBe("ATTESTATION_ONLY");
  });

  it("BLOCKED by default", () => {
    expect(
      resolveTransmutationVerdict({
        bridgeDeployed: false,
        bridgeFunded: false,
        claimSucceeded: false,
        iouMinted: false,
        attestationOnly: false,
      }),
    ).toBe("BLOCKED");
  });
});

describe("composeTransmutation137 artifact", () => {
  it("produces valid claim calldata with zero msg.value", () => {
    const a = composeTransmutation137({ generatedAt: "2026-08-31T12:00:00.000Z" });
    expect(a.kind).toBe("transmutation-137");
    expect(a.canonicalEth).toBe(CANONICAL_BOOTY_ETH);
    expect(a.claimCalldata.valueWei).toBe("0");
    expect(a.claimCalldata.function).toBe("claimStarkProof");
    expect(a.claimCalldata.calldataPreview).toMatch(/^0x/);
    expect(a.verdict).toBe("BLOCKED");
  });

  it("binds stark snapshot lock commitment", () => {
    const stark = defaultStarkSnapshot();
    const a = composeTransmutation137({ generatedAt: "2026-08-31T12:00:00.000Z", stark });
    expect(a.attestationRoots.lockCommitment).toBe(`0x${stark.lock.commitment}`);
    expect(a.depositLockCalldata.requiredDepositWei).toBe(stark.lock.amountWei);
  });

  it("summary mentions honesty and verdict", () => {
    const a = composeTransmutation137({ generatedAt: "2026-08-31T12:00:00.000Z" });
    const text = summarizeTransmutation137(a);
    expect(text).toMatch(/Transmutation 137/);
    expect(text).toMatch(/verdict BLOCKED/);
    expect(text).toMatch(/NOT ETH|proof-ledger/i);
  });
});
