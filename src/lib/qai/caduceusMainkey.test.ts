import { describe, it, expect } from "vitest";
import {
  CADUCEUS_LOWER_CONSTANT_HEX,
  caduceusMainkeyMnemonic,
  caduceusMainkeyEthAddress,
  caduceusMainkeyEntropyHex,
} from "./caduceusMainkey";

describe("caduceusMainkey", () => {
  it("derives 12-word mnemonic from lower constant", () => {
    expect(caduceusMainkeyEntropyHex()).toBe("06005d1b3e3caff4f55e4ccc0db5a977");
    const words = caduceusMainkeyMnemonic().split(" ");
    expect(words).toHaveLength(12);
    expect(CADUCEUS_LOWER_CONSTANT_HEX).toBe("bf58476d1ce4e5b9");
  });

  it("derives stable ETH address at m/44'/60'/0'/0/0", () => {
    expect(caduceusMainkeyEthAddress(0)).toBe("0x5806A2baa728DF1672Cf6Fa17f8b1f36f9D4024E");
  });
});
