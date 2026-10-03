import { describe, it, expect } from "vitest";
import {
  SECP256K1_P,
  SECP256K1_N,
  SECP256K1_G,
  SECP256K1_PRIME_TAIL,
  modInv,
  pointAdd,
  scalarMul,
  deriveCompressedPubkey,
  liftXOnlyEvenY,
  isOnCurve,
} from "./btcSecp256k1";
import { schnorr } from "@noble/secp256k1";
import { BTC_PARAMETER_MAP } from "./btcCurveParameters";

describe("btcSecp256k1", () => {
  it("matches standard p = 2^256 - 2^32 - 977", () => {
    expect(SECP256K1_P).toBe(2n ** 256n - 2n ** 32n - 977n);
    expect(SECP256K1_PRIME_TAIL).toBe(977n);
  });

  it("G is on curve and 2G doubles correctly", () => {
    expect(isOnCurve(SECP256K1_G)).toBe(true);
    const dbl = pointAdd(SECP256K1_G, SECP256K1_G);
    expect(dbl).not.toBeNull();
    expect(scalarMul(2n)).toEqual(dbl);
  });

  it("scalar mul matches noble x-only for privkey 1", () => {
    const sk = new Uint8Array(32);
    sk[31] = 1;
    const nobleX = schnorr.getPublicKey(sk);
    const ours = deriveCompressedPubkey(1n);
    expect(Buffer.from(ours.slice(1)).toString("hex")).toBe(Buffer.from(nobleX).toString("hex"));
    expect(ours[0]).toBe(0x02); // G has even y
  });

  it("modInv is inverse mod p", () => {
    const a = 123456789n;
    expect((a * modInv(a, SECP256K1_P)) % SECP256K1_P).toBe(1n);
  });

  it("liftXOnlyEvenY matches G x coordinate", () => {
    const lifted = liftXOnlyEvenY(SECP256K1_G![0]!);
    expect(lifted![0]).toBe(SECP256K1_G![0]);
    expect(lifted![1] % 2n).toBe(0n);
  });

  it("n is prime order boundary", () => {
    expect(scalarMul(SECP256K1_N)).toBeNull();
  });
});

describe("btcCurveParameters", () => {
  it("marks 137 and φ as outside curve equation", () => {
    const p137 = BTC_PARAMETER_MAP.find((e) => e.symbol === "137");
    const phi = BTC_PARAMETER_MAP.find((e) => e.symbol === "φ");
    expect(p137?.entersCurveEquation).toBe(false);
    expect(phi?.entersCurveEquation).toBe(false);
  });

  it("marks 2^9 tail as inside field prime only", () => {
    const nine = BTC_PARAMETER_MAP.find((e) => e.symbol === "977");
    expect(nine?.entersCurveEquation).toBe(true);
  });
});
