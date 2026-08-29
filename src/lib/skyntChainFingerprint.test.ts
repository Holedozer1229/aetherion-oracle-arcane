import { describe, expect, it } from "vitest";
import { getAddress } from "viem";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import {
  applySkyntChainLive,
  buildSkyntChainFingerprint,
  eip55Address,
} from "./skyntChainFingerprint";

describe("skyntChainFingerprint", () => {
  it("checksums as a virgin EVM address, not the SKYNT portfolio", () => {
    const fp = buildSkyntChainFingerprint();
    expect(fp.evmAddress).toBe("0x262067626B978D9aE83188315005847B6B8546b6");
    expect(fp.evmAddress).toBe(getAddress("0x262067626b978d9ae83188315005847b6b8546b6"));
    expect(eip55Address("262067626b978d9ae83188315005847b6b8546b6")).toBe(fp.evmAddress);
    expect(fp.equalsSkyntPortfolio).toBe(false);
    expect(fp.equalsTreasureVault).toBe(false);
    expect(fp.evmAddress.toLowerCase()).not.toBe(SKYNT_SOURCE_WALLET.toLowerCase());
    expect(fp.evmAddress.toLowerCase()).not.toBe(TREASURE_VAULT.toLowerCase());
    expect(fp.encodings.litecoinP2pkh).toBe("LNhYkxhpYyAa2w4XCVuDL3Th27FJHttkET");
    expect(fp.encodings.litecoinP2wpkh.startsWith("ltc1q")).toBe(true);
    expect(fp.encodings.dogeP2pkh.startsWith("D")).toBe(true);
    expect(fp.encodings.dashP2pkh.startsWith("X")).toBe(true);
    expect(fp.encodings.tron.startsWith("T")).toBe(true);
    expect(fp.encodings.bitcoinCashLegacy).toBe(fp.encodings.bitcoinP2pkh);
    expect(fp.notSolanaPubkey).toBe(true);
    expect(fp.closestFamily).toBe("evm-address-shape");
  });

  it("keeps not-L2-already when every EVM probe is empty", () => {
    const fp = applySkyntChainLive(buildSkyntChainFingerprint(), [
      { id: "zksync", name: "zkSync Era", chainId: 324, wei: "0", nonce: 0, hasCode: false, rpcOk: true },
    ], [
      { family: "ltc", address: "LNhYkxhpYyAa2w4XCVuDL3Th27FJHttkET", sats: 0, txs: 0, ok: true },
    ]);
    expect(fp.liveHits).toBe(0);
    expect(fp.honesty.notL2EthAlready).toBe(true);
    expect(fp.closestFamily).toBe("evm-address-shape");
  });
});
