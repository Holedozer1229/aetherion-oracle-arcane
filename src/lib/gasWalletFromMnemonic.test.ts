import { describe, it, expect } from "vitest";
import {
  BIP39_TEST_MNEMONIC,
  evmAddressFromMnemonic,
  btcAddressFromMnemonic,
} from "./gasWalletFromMnemonic";

describe("gasWalletFromMnemonic", () => {
  it("derives known BIP39 test EVM address", () => {
    expect(evmAddressFromMnemonic(BIP39_TEST_MNEMONIC)).toBe(
      "0x9858EfFD232B4033E47d90003D41EC34EcaEda94",
    );
  });

  it("derives known BIP39 test BTC native segwit address", () => {
    expect(btcAddressFromMnemonic(BIP39_TEST_MNEMONIC)).toBe(
      "bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu",
    );
  });
});
