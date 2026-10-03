import { describe, expect, it } from "vitest";
import {
  INSTANT_BTC_BITS,
  INSTANT_BTC_HONESTY,
  runInstantBtcMine,
  instantBtcMineLines,
} from "./instantBtcMine";
import { createDualKey } from "./caduceusChain";
import { attemptBitcoinBlockSync } from "./bitcoinBlockMine";
import { BITCOIN_GENESIS_TXID } from "./skyntBitcoinWitness";
import { genesisTip } from "./retrocausalBlockFire";

describe("instantBtcMine", () => {
  it("finds a block instantly with easy bits (offline meta)", () => {
    const dualKey = createDualKey();
    const tip = genesisTip();
    const raw = attemptBitcoinBlockSync({
      dualKey,
      maxHashes: 50_000,
      bitsOverride: INSTANT_BTC_BITS,
      meta: { tip, bits: INSTANT_BTC_BITS, prevHash: BITCOIN_GENESIS_TXID },
    });
    expect(raw.found).toBe(true);
    expect(raw.hashesTried).toBeLessThan(50_000);
    expect(raw.header?.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("instantBtcMineLines includes elapsed and found", async () => {
    const dualKey = createDualKey();
    const tip = genesisTip();
    const started = Date.now();
    const raw = attemptBitcoinBlockSync({
      dualKey,
      maxHashes: 50_000,
      bitsOverride: INSTANT_BTC_BITS,
      meta: { tip, bits: INSTANT_BTC_BITS, prevHash: BITCOIN_GENESIS_TXID },
    });
    const lines = instantBtcMineLines({
      kind: "instant-btc-mine",
      version: "1.0.0",
      updatedAt: new Date().toISOString(),
      elapsedMs: Date.now() - started,
      found: raw.found,
      bitsUsed: INSTANT_BTC_BITS,
      bitsHex: `0x${INSTANT_BTC_BITS.toString(16)}`,
      networkBits: null,
      mainnetAcceptable: false,
      merkabaVerified: true,
      merkabaDigestHex: "a".repeat(64),
      attempt: {
        hashesTried: raw.hashesTried,
        height: raw.height,
        coinbase: raw.coinbase,
        header: raw.header,
        blockHex: raw.blockHex,
        submitted: raw.submitted,
      },
      dualKey,
      honesty: { note: INSTANT_BTC_HONESTY },
    });
    expect(lines.some((l) => l.includes("found"))).toBe(true);
  });
});
