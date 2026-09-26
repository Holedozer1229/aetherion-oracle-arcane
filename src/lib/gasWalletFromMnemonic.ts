/**
 * Derive documented gas-operator addresses from a BIP39 mnemonic.
 * Default path: EVM m/44'/60'/0'/0/0 (same address on all EVM chains).
 */
import { createHash } from "node:crypto";
import { mnemonicToSeedSync } from "@scure/bip39";
import { HDKey } from "@scure/bip32";
import { bech32 } from "@scure/base";
import { privateKeyToAccount } from "viem/accounts";

export const BIP39_TEST_MNEMONIC =
  "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

export const EVM_GAS_DERIVATION_PATH = "m/44'/60'/0'/0/0";
export const BTC_GAS_DERIVATION_PATH = "m/84'/0'/0'/0/0";
export const SOLANA_GAS_DERIVATION_PATH = "m/44'/501'/0'/0'";

export function evmPrivateKeyFromMnemonic(
  mnemonic: string,
  path = EVM_GAS_DERIVATION_PATH,
  passphrase = "",
): `0x${string}` {
  const seed = mnemonicToSeedSync(mnemonic, passphrase);
  const node = HDKey.fromMasterSeed(seed).derive(path);
  if (!node.privateKey) throw new Error("gasWalletFromMnemonic: missing EVM private key");
  return `0x${Buffer.from(node.privateKey).toString("hex")}` as `0x${string}`;
}

export function evmAddressFromMnemonic(
  mnemonic: string,
  path = EVM_GAS_DERIVATION_PATH,
  passphrase = "",
): `0x${string}` {
  return privateKeyToAccount(evmPrivateKeyFromMnemonic(mnemonic, path, passphrase)).address;
}

function p2wpkhMainnet(pubkey: Uint8Array): string {
  const sha = createHash("sha256").update(pubkey).digest();
  const h160 = createHash("ripemd160").update(sha).digest();
  return bech32.encode("bc", [0, ...bech32.toWords(Uint8Array.from(h160))]);
}

export function btcAddressFromMnemonic(mnemonic: string, path = BTC_GAS_DERIVATION_PATH, passphrase = "") {
  const seed = mnemonicToSeedSync(mnemonic, passphrase);
  const node = HDKey.fromMasterSeed(seed).derive(path);
  if (!node.publicKey) throw new Error("gasWalletFromMnemonic: missing BTC public key");
  return p2wpkhMainnet(node.publicKey);
}

export function solanaSeedFromMnemonic(mnemonic: string, path = SOLANA_GAS_DERIVATION_PATH, passphrase = "") {
  const seed = mnemonicToSeedSync(mnemonic, passphrase);
  const node = HDKey.fromMasterSeed(seed).derive(path);
  if (!node.privateKey || node.privateKey.length < 32) {
    throw new Error("gasWalletFromMnemonic: missing Solana seed");
  }
  return node.privateKey.slice(0, 32);
}

export function gasWalletSummary(mnemonic: string, passphrase = "") {
  return {
    evm: {
      path: EVM_GAS_DERIVATION_PATH,
      address: evmAddressFromMnemonic(mnemonic, EVM_GAS_DERIVATION_PATH, passphrase),
    },
    btc: {
      path: BTC_GAS_DERIVATION_PATH,
      address: btcAddressFromMnemonic(mnemonic, BTC_GAS_DERIVATION_PATH, passphrase),
    },
    solana: {
      path: SOLANA_GAS_DERIVATION_PATH,
      note: "First 32 bytes of derived secret used as Solana Keypair seed",
    },
    honesty: {
      bip39TestVectorIsPublic: mnemonic.trim() === BIP39_TEST_MNEMONIC,
      mainnetGasOnlyFromRealL1Balance: true,
    },
  };
}
