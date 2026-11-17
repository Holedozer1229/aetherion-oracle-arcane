import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from "@scure/bip39";
// @ts-expect-error - subpath export present at runtime even if types don't expose it
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { HDKey } from "@scure/bip32";
import * as btc from "@scure/btc-signer";
import { mnemonicToAccount } from "viem/accounts";

export interface AetherionWallet {
  mnemonic: string;
  btcAddress: string;   // BIP86 taproot mainnet (bc1p...)
  ethAddress: `0x${string}`;
}

const BTC_PATH = "m/86'/0'/0'/0/0"; // taproot single-key
const ETH_PATH = "m/44'/60'/0'/0/0";

function deriveBtcTaproot(seed: Uint8Array): string {
  const root = HDKey.fromMasterSeed(seed);
  const child = root.derive(BTC_PATH);
  if (!child.publicKey) throw new Error("Failed to derive BTC public key");
  // x-only pubkey for taproot is bytes 1..33 of the compressed pubkey
  const xOnly = child.publicKey.slice(1, 33);
  const p2tr = btc.p2tr(xOnly, undefined, btc.NETWORK);
  if (!p2tr.address) throw new Error("Failed to encode taproot address");
  return p2tr.address;
}

export function createWalletFromMnemonic(mnemonic: string): AetherionWallet {
  if (!validateMnemonic(mnemonic, wordlist)) throw new Error("Invalid mnemonic");
  const seed = mnemonicToSeedSync(mnemonic);
  const btcAddress = deriveBtcTaproot(seed);
  const eth = mnemonicToAccount(mnemonic);
  return { mnemonic, btcAddress, ethAddress: eth.address };
}

export function generateWallet(): AetherionWallet {
  const mnemonic = generateMnemonic(wordlist, 128); // 12 words
  return createWalletFromMnemonic(mnemonic);
}
