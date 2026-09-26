/**
 * Caduceus lower-staff constant → BIP39 mnemonic (entropy path).
 * Mirrors mainkey ritual: SHA256(0xbf58476d1ce4e5b9) → first 16 bytes → 12 words.
 */
import { createHash } from "node:crypto";
import { entropyToMnemonic, mnemonicToSeedSync } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { HDKey } from "@scure/bip32";
import { privateKeyToAccount } from "viem/accounts";

export const CADUCEUS_LOWER_CONSTANT_HEX = "bf58476d1ce4e5b9";

export function caduceusMainkeyEntropyHex(): string {
  return createHash("sha256")
    .update(Buffer.from(CADUCEUS_LOWER_CONSTANT_HEX, "hex"))
    .digest("hex")
    .slice(0, 32);
}

export function caduceusMainkeyMnemonic(): string {
  const entropy = Uint8Array.from(Buffer.from(caduceusMainkeyEntropyHex(), "hex"));
  return entropyToMnemonic(entropy, wordlist);
}

export function caduceusMainkeyEthAddress(index = 0): string {
  const seed = mnemonicToSeedSync(caduceusMainkeyMnemonic());
  const root = HDKey.fromMasterSeed(seed);
  const child = root.derive(`m/44'/60'/0'/0/${index}`);
  if (!child.privateKey) throw new Error("caduceusMainkey: missing derived private key");
  const hex = `0x${Buffer.from(child.privateKey).toString("hex")}` as `0x${string}`;
  return privateKeyToAccount(hex).address;
}

export function caduceusMainkeySummary(maxAccounts = 3) {
  const accounts = Array.from({ length: maxAccounts }, (_, i) => ({
    index: i,
    path: `m/44'/60'/0'/0/${i}`,
    address: caduceusMainkeyEthAddress(i),
  }));
  return {
    constantHex: `0x${CADUCEUS_LOWER_CONSTANT_HEX}`,
    entropyHex: caduceusMainkeyEntropyHex(),
    mnemonicWordCount: caduceusMainkeyMnemonic().split(" ").length,
    accounts,
    note: "Lower-staff ritual key — not SKYNT 137 ETH proof-ledger; L1 balance must be checked separately",
  };
}
