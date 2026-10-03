#!/usr/bin/env node
/**
 * Print full BTC secp256k1 curve math + 137/9/φ parameter map.
 *
 *   npm run btc:curve
 */
import { secp256k1ParameterSummary } from "../src/lib/crypto/btcSecp256k1.ts";
import { btcParameterMapTrace } from "../src/lib/crypto/btcCurveParameters.ts";
import {
  SECP256K1_G,
  scalarMul,
  pointAdd,
  modInv,
} from "../src/lib/crypto/btcSecp256k1.ts";

console.log(secp256k1ParameterSummary().join("\n"));
console.log("");
console.log(btcParameterMapTrace().join("\n"));
console.log("");
console.log("── sanity: 3G = G+G+G ──");
const threeG = pointAdd(SECP256K1_G, pointAdd(SECP256K1_G, SECP256K1_G));
const mul3 = scalarMul(3n);
console.log(`  match · ${threeG?.[0] === mul3?.[0] && threeG?.[1] === mul3?.[1]}`);
console.log(`  modInv(2) · ${modInv(2n).toString(16).slice(0, 16)}…`);
