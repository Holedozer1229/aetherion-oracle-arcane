/**
 * lib/crypto.js — Bitcoin Cryptographic Primitives
 * secp256k1, BIP32, BIP340 Schnorr, BIP143/BIP341 sighash,
 * Bech32/Bech32m, Base58, Hash functions
 */

import { createHash, randomBytes } from 'crypto';

// ═══════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════

export const P = 2n ** 256n - 2n ** 32n - 2n ** 9n - 2n ** 8n - 2n ** 7n - 2n ** 6n - 2n ** 4n - 1n;
export const N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
export const A = 0n;
export const B = 7n;
export const Gx = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n;
export const Gy = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n;
export const G = [Gx, Gy];

// ═══════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════

function mod(a, m) {
  return ((a % m) + m) % m;
}

function modInv(a, n) {
  // Extended Euclidean algorithm
  let [old_r, r] = [a, n];
  let [old_s, s] = [1n, 0n];
  while (r !== 0n) {
    const q = old_r / r;
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }
  return mod(old_s, n);
}

export function uint8ArrayEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function hexToBytes(hex) {
  return Uint8Array.from(Buffer.from(hex, 'hex'));
}

export function bytesToHex(bytes) {
  return Buffer.from(bytes).toString('hex');
}

export function numberToBytes(n, len = 32) {
  return hexToBytes(n.toString(16).padStart(len * 2, '0'));
}

export function bytesToNumber(bytes) {
  return BigInt('0x' + bytesToHex(bytes));
}

// ═══════════════════════════════════════════════════
// HASH FUNCTIONS
// ═══════════════════════════════════════════════════

export function sha256(data) {
  return createHash('sha256').update(Buffer.from(data)).digest();
}

export function hash256(data) {
  return sha256(sha256(data));
}

export function ripemd160(data) {
  return createHash('ripemd160').update(Buffer.from(data)).digest();
}

export function hash160(data) {
  return ripemd160(sha256(data));
}

export function taggedHash(tag, msg) {
  const tagHash = sha256(tag);
  return sha256(Buffer.concat([tagHash, tagHash, Buffer.from(msg)]));
}

// ═══════════════════════════════════════════════════
// SECP256K1 CURVE
// ═══════════════════════════════════════════════════

export function ptAdd(p, q) {
  if (p === null) return q;
  if (q === null) return p;
  if (p[0] === q[0] && p[1] !== q[1]) return null;

  let lam;
  if (p[0] === q[0] && p[1] === q[1]) {
    // Point doubling
    lam = (3n * p[0] * p[0]) * modInv(2n * p[1], P) % P;
  } else {
    // Point addition
    lam = (q[1] - p[1]) * modInv(q[0] - p[0], P) % P;
  }

  const x = (lam * lam - p[0] - q[0]) % P;
  const y = (lam * (p[0] - x) - p[1]) % P;
  return [mod(x, P), mod(y, P)];
}

export function ptMul(k, p = null) {
  if (p === null) p = [...G];
  let r = null;
  let d = [...p];
  while (k > 0n) {
    if (k & 1n) r = ptAdd(r, d);
    d = ptAdd(d, d);
    k >>= 1n;
  }
  return r;
}

export function derivePubkey(priv, compressed = true) {
  const pub = ptMul(priv);
  const x = pub[0];
  const y = pub[1];
  if (compressed) {
    const prefix = y % 2n === 0n ? 0x02 : 0x03;
    return Buffer.concat([Buffer.from([prefix]), numberToBytes(x)]);
  }
  return Buffer.concat([Buffer.from([0x04]), numberToBytes(x), numberToBytes(y)]);
}

// ═══════════════════════════════════════════════════
// ECDSA SIGNATURES
// ═══════════════════════════════════════════════════

export function deterministicK(msgHash, priv) {
  const privBytes = numberToBytes(priv);
  const k = bytesToNumber(sha256(Buffer.concat([Buffer.from(msgHash), privBytes]))) % N;
  return k === 0n ? 1n : k;
}

export function signECDSA(msgHash, priv) {
  const z = bytesToNumber(msgHash) % N;
  const k = deterministicK(msgHash, priv);
  const R = ptMul(k);
  const r = R[0] % N;
  const s = (modInv(k, N) * (z + r * priv)) % N;
  return [r, s > N / 2n ? N - s : s];
}

export function derEncode(r, s) {
  let rb = numberToBytes(r);
  let sb = numberToBytes(s);
  if (rb[0] & 0x80) rb = Buffer.concat([Buffer.from([0x00]), rb]);
  if (sb[0] & 0x80) sb = Buffer.concat([Buffer.from([0x00]), sb]);
  const inner = Buffer.concat([
    Buffer.from([0x02, rb.length]), rb,
    Buffer.from([0x02, sb.length]), sb
  ]);
  return Buffer.concat([Buffer.from([0x30, inner.length]), inner]);
}

// ═══════════════════════════════════════════════════
// BIP340 SCHNORR SIGNATURES
// ═══════════════════════════════════════════════════

export function schnorrSign(msgHash, seckey) {
  const d0 = numberToBytes(seckey);
  const P_point = ptMul(seckey);

  let d;
  let seckeyNeg;
  if (P_point[1] & 1n) {
    d = numberToBytes(N - seckey);
    seckeyNeg = N - seckey;
  } else {
    d = d0;
    seckeyNeg = seckey;
  }

  const aux = Buffer.alloc(32, 0);
  const t = taggedHash('BIP0340/aux', aux);
  const k0 = bytesToNumber(sha256(Buffer.concat([t, d, Buffer.from(msgHash)]))) % N;

  const R = ptMul(k0);
  const k = (R[1] & 1n) === 0n ? k0 : N - k0;
  const rBytes = numberToBytes(R[0]);
  const P_bytes = numberToBytes(ptMul(seckeyNeg)[0]);
  const e = bytesToNumber(taggedHash('BIP0340/challenge', Buffer.concat([rBytes, P_bytes, Buffer.from(msgHash)])));
  const s = (k + e * seckeyNeg) % N;

  return Buffer.concat([rBytes, numberToBytes(s)]);
}

// ═══════════════════════════════════════════════════
// BIP32 KEY DERIVATION
// ═══════════════════════════════════════════════════

export function deriveMaster(seed) {
  const I = createHash('sha512').update(Buffer.concat([Buffer.from('Bitcoin seed'), Buffer.from(seed)])).digest();
  return [I.subarray(0, 32), I.subarray(32, 64)];
}

export function ckd(priv, chain, index) {
  const hardened = index >= 0x80000000;
  let data;
  if (hardened) {
    data = Buffer.concat([Buffer.from([0x00]), numberToBytes(priv), Buffer.from(new Uint32Array([index]).buffer).reverse()]);
  } else {
    const pub = derivePubkey(priv);
    data = Buffer.concat([pub, Buffer.from(new Uint32Array([index]).buffer).reverse()]);
  }
  const I = createHash('sha512').update(Buffer.concat([chain, data])).digest();
  const IL = bytesToNumber(I.subarray(0, 32));
  const IR = I.subarray(32, 64);
  const childPriv = (IL + priv) % N;
  return [childPriv, IR];
}

export function deriveKey(masterPriv, masterChain, path) {
  let priv = masterPriv;
  let chain = masterChain;
  const components = path.split('/').slice(1);
  for (const comp of components) {
    let idx = parseInt(comp.replace("'", ''), 10);
    if (comp.endsWith("'")) idx |= 0x80000000;
    [priv, chain] = ckd(priv, chain, idx);
  }
  const pub = ptMul(priv);
  return [priv, pub[0], chain];
}

// ═══════════════════════════════════════════════════
// BECH32 / BECH32M
// ═══════════════════════════════════════════════════

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6ua7l';

function bech32Polymod(values) {
  const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      chk ^= gen[i] * ((top >> i) & 1);
    }
  }
  return chk;
}

function bech32ConvertBits(data, fromBits, toBits, pad = true) {
  let acc = 0;
  let bits = 0;
  const ret = [];
  const maxv = (1 << toBits) - 1;
  const maxAcc = (1 << (fromBits + toBits - 1)) - 1;
  for (const value of data) {
    acc = ((acc << fromBits) | value) & maxAcc;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) {
      ret.push((acc << (toBits - bits)) & maxv);
    }
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv)) {
    return null;
  }
  return ret;
}

export function bech32Encode(hrp, witver, program) {
  const data = [witver, ...bech32ConvertBits([...program], 8, 5)];
  const chk = bech32Polymod([
    ...hrp.split('').map(c => c.charCodeAt(0) >> 5),
    0,
    ...hrp.split('').map(c => c.charCodeAt(0) & 31),
    ...data,
    0, 0, 0, 0, 0, 0
  ]) ^ (witver === 0 ? 1 : 0x2bc830a3);
  const checksum = [];
  for (let i = 0; i < 6; i++) {
    checksum.push((chk >> (5 * (5 - i))) & 31);
  }
  return hrp + '1' + [...data, ...checksum].map(v => BECH32_CHARSET[v]).join('');
}

export function bech32Decode(addr) {
  const idx = addr.lastIndexOf('1');
  if (idx < 1) throw new Error('Invalid bech32 address');
  const hrp = addr.slice(0, idx);
  const dataStr = addr.slice(idx + 1);
  if (dataStr.length < 6) throw new Error('Invalid bech32 data');

  const data = [];
  for (const c of dataStr) {
    const pos = BECH32_CHARSET.indexOf(c);
    if (pos === -1) throw new Error(`Invalid bech32 character: ${c}`);
    data.push(pos);
  }

  const payload = data.slice(0, -6);
  const checksum = data.slice(-6);
  const polymod = bech32Polymod([
    ...hrp.split('').map(c => c.charCodeAt(0) >> 5),
    0,
    ...hrp.split('').map(c => c.charCodeAt(0) & 31),
    ...data
  ]);

  const witver = payload[0];
  const expected = witver === 0 ? 1 : 0x2bc830a3;
  if (polymod !== expected) throw new Error('Invalid bech32 checksum');

  const program5 = payload.slice(1);
  const program8 = bech32ConvertBits(program5, 5, 8, false);
  if (program8 === null) throw new Error('Invalid bech32 program');

  return [witver, Buffer.from(program8)];
}

// ═══════════════════════════════════════════════════
// BASE58
// ═══════════════════════════════════════════════════

const B58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function base58Encode(data) {
  let n = BigInt('0x' + Buffer.from(data).toString('hex'));
  let result = '';
  while (n > 0n) {
    const [q, r] = [n / 58n, n % 58n];
    result = B58_ALPHABET[Number(r)] + result;
    n = q;
  }
  for (const byte of data) {
    if (byte === 0) result = '1' + result;
    else break;
  }
  return result;
}

export function base58Decode(str) {
  let n = 0n;
  for (const c of str) {
    const idx = B58_ALPHABET.indexOf(c);
    if (idx === -1) throw new Error(`Invalid base58 character: ${c}`);
    n = n * 58n + BigInt(idx);
  }
  const hex = n.toString(16);
  const padded = hex.length % 2 ? '0' + hex : hex;
  const bytes = Buffer.from(padded, 'hex');

  let leading = 0;
  for (const c of str) {
    if (c === '1') leading++;
    else break;
  }
  return Buffer.concat([Buffer.alloc(leading), bytes]);
}

export function base58CheckEncode(version, data) {
  const payload = Buffer.concat([Buffer.from([version]), data]);
  const checksum = hash256(payload).subarray(0, 4);
  return base58Encode(Buffer.concat([payload, checksum]));
}

export function base58CheckDecode(str) {
  const decoded = base58Decode(str);
  const payload = decoded.subarray(0, -4);
  const checksum = decoded.subarray(-4);
  const hash = hash256(payload).subarray(0, 4);
  if (!uint8ArrayEqual(checksum, hash)) throw new Error('Invalid base58 checksum');
  return [payload[0], payload.subarray(1)];
}

// ═══════════════════════════════════════════════════
// WIF
// ═══════════════════════════════════════════════════

export function wifEncode(priv, compressed = true, testnet = false) {
  const version = testnet ? 0xef : 0x80;
  const data = Buffer.concat([Buffer.from([version]), numberToBytes(priv), compressed ? Buffer.from([0x01]) : Buffer.alloc(0)]);
  const checksum = hash256(data).subarray(0, 4);
  return base58Encode(Buffer.concat([data, checksum]));
}

export function wifDecode(wif) {
  const decoded = base58Decode(wif);
  const payload = decoded.subarray(0, -4);
  const checksum = decoded.subarray(-4);
  const hash = hash256(payload).subarray(0, 4);
  if (!uint8ArrayEqual(checksum, hash)) throw new Error('Invalid WIF checksum');
  const compressed = payload.length === 34;
  const priv = bytesToNumber(payload.subarray(1, 33));
  const testnet = payload[0] === 0xef;
  return [priv, compressed, testnet];
}

// ═══════════════════════════════════════════════════
// VARINT
// ═══════════════════════════════════════════════════

export function varint(n) {
  if (n < 0xFD) return Buffer.from([n]);
  if (n <= 0xFFFF) return Buffer.concat([Buffer.from([0xFD]), Buffer.from(new Uint16Array([n]).buffer).reverse()]);
  if (n <= 0xFFFFFFFF) return Buffer.concat([Buffer.from([0xFE]), Buffer.from(new Uint32Array([n]).buffer).reverse()]);
  return Buffer.concat([Buffer.from([0xFF]), Buffer.from(new BigUint64Array([BigInt(n)]).buffer).reverse()]);
}

// ═══════════════════════════════════════════════════
// ADDRESS CONVERSIONS
// ═══════════════════════════════════════════════════

export function pubkeyToP2WPKH(pubkey) {
  const h160 = hash160(pubkey);
  return bech32Encode('bc', 0, h160);
}

export function pubkeyToP2TR(pubkey) {
  const x = pubkey.length === 33 ? pubkey.subarray(1) : pubkey.subarray(1, 33);
  const tweak = taggedHash('TapTweak', x);
  const Q = ptAdd(ptMul(bytesToNumber(x)), ptMul(bytesToNumber(tweak)));
  return bech32Encode('bc', 1, numberToBytes(Q[0]));
}

export function addressToScriptPubkey(addr) {
  if (addr.startsWith('bc1q')) {
    // Bech32 P2WPKH
    const [witver, program] = bech32Decode(addr);
    if (witver === 0 && program.length === 20) {
      return Buffer.concat([Buffer.from([0x00, 0x14]), program]);
    }
    if (witver === 0 && program.length === 32) {
      return Buffer.concat([Buffer.from([0x00, 0x20]), program]);
    }
  }
  if (addr.startsWith('bc1p')) {
    // Bech32m P2TR
    const [witver, program] = bech32Decode(addr);
    if (witver === 1 && program.length === 32) {
      return Buffer.concat([Buffer.from([0x51, 0x20]), program]);
    }
  }
  if (addr.startsWith('1') || addr.startsWith('3') || addr.startsWith('m') || addr.startsWith('n') || addr.startsWith('2')) {
    // Base58 P2PKH or P2SH
    const [version, hash] = base58CheckDecode(addr);
    if (version === 0x00 || version === 0x6f) {
      // P2PKH
      return Buffer.concat([Buffer.from([0x76, 0xa9, 0x14]), hash, Buffer.from([0x88, 0xac])]);
    }
    if (version === 0x05 || version === 0xc4) {
      // P2SH
      return Buffer.concat([Buffer.from([0xa9, 0x14]), hash, Buffer.from([0x87])]);
    }
  }
  throw new Error(`Unsupported address: ${addr}`);
}

// ═══════════════════════════════════════════════════
// REVERSAL UTILITIES
// ═══════════════════════════════════════════════════

export function reverseBuffer(buf) {
  return Buffer.from(buf).reverse();
}

// ═══════════════════════════════════════════════════
// DETERMINISTIC NONCE (RFC 6979 style)
// ═══════════════════════════════════════════════════

export function deterministicNonce(priv, msg) {
  const k = bytesToNumber(sha256(Buffer.concat([numberToBytes(priv), Buffer.from(msg)]))) % N;
  return k === 0n ? 1n : k;
}
