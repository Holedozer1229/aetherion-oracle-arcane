import { describe, it, expect } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import {
  buildEip191DataPayload,
  buildEip191MessagePayload,
  eip191MessageHash,
  verifyEip191Signature,
  EIP191_VERSION_DATA,
  EIP191_VERSION_MESSAGE,
} from "./eip191";

describe("eip191", () => {
  const testKey = "0x0000000000000000000000000000000000000000000000000000000000000001" as const;
  const account = privateKeyToAccount(testKey);

  it("builds v0x45 payload with 0x19 prefix", () => {
    const p = buildEip191MessagePayload("hello");
    expect(p.payloadBytes[0]).toBe(0x19);
    expect(p.payloadBytes[1]).toBe(EIP191_VERSION_MESSAGE);
    expect(p.versionLabel).toBe("ethereum-signed-message");
  });

  it("matches viem hashMessage for personal_sign", () => {
    const msg = "AETHERION test";
    const p = buildEip191MessagePayload(msg);
    expect(p.hash).toBe(eip191MessageHash(msg));
  });

  it("builds v0x00 data payload with validator", () => {
    const validator = account.address;
    const p = buildEip191DataPayload(validator, "0xdeadbeef");
    expect(p.payloadBytes[0]).toBe(0x19);
    expect(p.payloadBytes[1]).toBe(EIP191_VERSION_DATA);
    expect(p.intendedValidator?.toLowerCase()).toBe(validator.toLowerCase());
  });

  it("signs and verifies v0x45 round-trip", async () => {
    const message = "wallet attest round-trip";
    const sig = await account.signMessage({ message });
    expect(
      await verifyEip191Signature({
        message,
        signature: sig,
        expectedAddress: account.address,
        version: EIP191_VERSION_MESSAGE,
      }),
    ).toBe(true);
  });

  it("signs and verifies v0x00 round-trip", async () => {
    const message = "validator-bound data";
    const payload = buildEip191DataPayload(account.address, message);
    const sig = await account.sign({ hash: payload.hash });
    expect(
      await verifyEip191Signature({
        message,
        signature: sig,
        expectedAddress: account.address,
        version: EIP191_VERSION_DATA,
        intendedValidator: account.address,
      }),
    ).toBe(true);
  });
});
