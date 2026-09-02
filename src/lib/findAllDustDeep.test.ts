import { describe, expect, it } from "vitest";
import { founderVariantAddress, hdPathAddresses } from "./findAllDustDeep";

describe("findAllDustDeep", () => {
  it("founderVariantAddress is deterministic 0x address", () => {
    const a = founderVariantAddress("test-seed");
    const b = founderVariantAddress("test-seed");
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-fA-F0-9]{40}$/);
  });

  it("hdPathAddresses derives valid paths from test mnemonic", () => {
    const mnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
    const paths = hdPathAddresses(mnemonic, 3);
    expect(paths.length).toBe(3);
    for (const p of paths) {
      expect(p.path).toMatch(/^m\/44'/);
      expect(p.address).toMatch(/^0x[a-fA-F0-9]{40}$/);
    }
  });
});
