import { describe, expect, it } from "vitest";
import {
  AETHERION_CREATE2_SALT,
  computeTetraAttestationRoot,
  encodeAetherionClaimCalldata,
  encodeAetherionConstructor,
  encodeCreate2FactoryCall,
  encodeDepositLockCalldata,
  encodeL2HookCalldata,
  predictAetherionBridgeAddress,
  ZERO_ATTESTATION,
} from "./aetherionBridge";

const MOCK_BYTECODE = `0x${"60".repeat(200)}` as const;
const STATE_SIG = `0x${"ab".repeat(32)}` as const;
const TETRA_TIP = `0x${"cd".repeat(32)}` as const;
const LOCK = `0x${"ef".repeat(32)}` as const;
const TRACE = `0x${"12".repeat(32)}` as const;
const VAULT = "0xc5a47c9adab637d1caa791cce193079d22c8cb20" as const;

describe("aetherionBridge", () => {
  it("computes deterministic tetra attestation root", () => {
    const root = computeTetraAttestationRoot(TETRA_TIP);
    expect(root).toMatch(/^0x[a-f0-9]{64}$/);
    expect(computeTetraAttestationRoot(TETRA_TIP)).toBe(root);
  });

  it("encodes constructor deploy data", () => {
    const tetraRoot = computeTetraAttestationRoot(TETRA_TIP);
    const initCode = encodeAetherionConstructor(MOCK_BYTECODE, STATE_SIG, tetraRoot, VAULT, 137n * 10n ** 18n);
    expect(initCode.startsWith(MOCK_BYTECODE)).toBe(true);
    expect(initCode.length).toBeGreaterThan(MOCK_BYTECODE.length);
  });

  it("predicts CREATE2 address from init code", () => {
    const initCode = encodeAetherionConstructor(MOCK_BYTECODE, STATE_SIG, ZERO_ATTESTATION, VAULT);
    const addr = predictAetherionBridgeAddress(initCode);
    expect(addr).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(AETHERION_CREATE2_SALT.length).toBe(66);
  });

  it("encodes CREATE2 factory calldata", () => {
    const initCode = encodeAetherionConstructor(MOCK_BYTECODE, STATE_SIG, ZERO_ATTESTATION, VAULT);
    const call = encodeCreate2FactoryCall(initCode);
    expect(call.startsWith(AETHERION_CREATE2_SALT)).toBe(true);
  });

  it("encodes claimStarkProof with tetra attestation", () => {
    const calldata = encodeAetherionClaimCalldata({
      lockCommitment: LOCK,
      nonce: 1814332222n,
      stateSig: STATE_SIG,
      traceRoot: TRACE,
      tetraAttestation: computeTetraAttestationRoot(TETRA_TIP),
    });
    expect(calldata).toMatch(/^0x/);
    expect(calldata.length).toBeGreaterThan(10);
  });

  it("encodes depositLock and L2 hook calldata", () => {
    const dep = encodeDepositLockCalldata(LOCK, VAULT);
    const hook = encodeL2HookCalldata({ lockCommitment: LOCK, l2Recipient: VAULT, amount: 1n });
    expect(dep).toMatch(/^0x/);
    expect(hook).toMatch(/^0x/);
  });
});
