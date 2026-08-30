import { describe, expect, it } from "vitest";
import { SKYNT_LEDGER_ADDR, SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  BITCOIN_GENESIS_ADDRESS,
  buildSkyntAsBitcoin,
  hash160ToP2pkh,
  hash160ToP2sh,
  hash160ToP2wpkh,
  skyntLedgerHash160,
} from "./skyntAsBitcoin";

describe("skyntAsBitcoin", () => {
  it("reads the SKYNT ledger as a 20-byte hash160 and Base58Check P2PKH", () => {
    const h = skyntLedgerHash160();
    expect(h.length).toBe(20);
    expect(SKYNT_LEDGER_ADDR).toBe("skynt:262067626b978d9ae83188315005847b6b8546b6");
    expect(hash160ToP2pkh(h)).toBe("14UbVkPzUJvWn8NN2Muv42Pvott28rDsV7");
    expect(hash160ToP2sh(h)).toBe("35AcRHtS2DEtsJ4o9TaWUekrxRAjgwEJH3");
    expect(hash160ToP2wpkh(h)).toBe("bc1qycsxwcntj7xe46p33qc4qpvy0d4c234kjaxv20");
  });

  it("does not treat the costume as 137 BTC or a key", () => {
    const view = buildSkyntAsBitcoin();
    expect(view.rawBase58).toBe("Xor7i1191c1yZVQXKohVuAFWKEu");
    expect(view.bitcoin.p2pkh).not.toBe(BITCOIN_GENESIS_ADDRESS);
    expect(view.evmPortfolio.address).toBe(SKYNT_SOURCE_WALLET);
    expect(view.evmPortfolio.p2pkh).toBe("18oUJqfDeMHR6MK5aaAm3hXAMH5m1nxb92");
    expect(view.honesty.reencodingOnly).toBe(true);
    expect(view.honesty.notAPrivateKey).toBe(true);
    expect(view.honesty.doesNotMint137Btc).toBe(true);
    expect(view.honesty.bitcoinGenesisNeverSweep).toBe(true);
    expect(view.honesty.twentyBytesIsNotASignature).toBe(true);
    expect(view.witness.opReturn.scriptHex.startsWith("6a14")).toBe(true);
    expect(view.witness.signatures.bip322.containsSkynt).toBe(false);
    expect(view.chains.evmAddress).toBe("0x262067626B978D9aE83188315005847B6B8546b6");
    expect(view.chains.equalsSkyntPortfolio).toBe(false);
    expect(view.chains.closestFamily).toBe("evm-address-shape");
  });
});
