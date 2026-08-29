import { describe, expect, it } from "vitest";
import { getAddress, pad } from "viem";
import {
  ARTHURIAN_MNEMONIC,
  CREATE2_FACTORY,
  CREATE2_SALT32,
  CREATE2_SALT_SHORT,
  EXCAL_CREATE2_PREDICTED,
  EXCAL_PASTE_18,
  EXCAL_POSTED_ALLOC,
  GENESIS_MESSAGE,
  OP_RETURN_HEX,
  buildExcalCreate2Status,
  encodeExcalInitCode,
  expectedAddressFromPubkey,
  factoryCalldata,
  opReturnLast20,
  pasteIsTruncatedTail,
  predictExcalCreate2,
  salt32,
} from "./eip7949Excal";

describe("eip7949Excal", () => {
  it("derives OP_RETURN last 20 bytes and flags the 18-byte paste as a tail", () => {
    expect(opReturnLast20()).toBe(getAddress("0xec82d08b808082feeba68090b2d4a601ff7ff909"));
    expect(pasteIsTruncatedTail()).toBe(true);
    expect(EXCAL_PASTE_18.replace(/^0x/, "").length).toBe(36);
    expect(OP_RETURN_HEX.slice(-36)).toBe(EXCAL_PASTE_18.slice(2));
  });

  it("pads genesis nonce 0x7c2bac1d to 32 bytes", () => {
    expect(salt32()).toBe(pad("0x7c2bac1d", { size: 32 }));
    expect(CREATE2_SALT32).toBe("0x000000000000000000000000000000000000000000000000000000007c2bac1d");
    expect(CREATE2_SALT_SHORT).toBe("0x7c2bac1d");
  });

  it("predicts CREATE2 from factory + salt + initcode and never uses the 18-byte paste", () => {
    const init = encodeExcalInitCode("0x6080604052", "0x0000000000000000000000000000000000000001");
    const addr = predictExcalCreate2(init);
    expect(addr).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(addr.toLowerCase()).not.toContain("d08b808082feeba68090b2d4");
    expect(factoryCalldata(init).startsWith(CREATE2_SALT32)).toBe(true);
    expect(CREATE2_FACTORY).toBe("0x4e59b44847b379578588920cA78FbF26c0B4956C");
    expect(EXCAL_CREATE2_PREDICTED).toBe("0x1E4529cF826a79fd3b0E033Ff00dCDB3091c77B2");
    expect(EXCAL_CREATE2_PREDICTED.toLowerCase()).not.toBe(
      "0xd8b934580fce35a11b58c6d73adee468a2833fa8",
    );
  });

  it("keeps Bitcoin genesis attestation-only and fail-closes without gas", () => {
    const status = buildExcalCreate2Status({
      predicted: "0x1111111111111111111111111111111111111111",
      factoryHasCode: true,
      operatorWei: 0n,
      live: true,
    });
    expect(status.blockers).toContain("operator_l1_empty");
    expect(status.broadcast).toBe("FAIL_CLOSED");
    expect(status.honesty.bitcoinGenesisIsAttestationOnly).toBe(true);
    expect(status.honesty.doesNotMint137Eth).toBe(true);
    expect(status.honesty.factoryMustNotBeOwner).toBe(true);
    expect(ARTHURIAN_MNEMONIC.split(" ")).toHaveLength(13);
    expect(GENESIS_MESSAGE).toContain("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
    expect(EXCAL_POSTED_ALLOC.toLowerCase()).toBe("0xd8b934580fce35a11b58c6d73adee468a2833fa8");
    expect(expectedAddressFromPubkey()).toMatch(/^0x[a-fA-F0-9]{40}$/);
  });
});
