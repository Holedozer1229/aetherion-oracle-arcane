#!/usr/bin/env node
/**
 * Scan multi-chain L1 balances for GAS_WALLET_MNEMONIC (default: BIP39 test vector).
 *
 *   npm run gas:wallet:verify
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet, polygon, arbitrum, optimism, base, bsc, avalanche, zkSync } from "viem/chains";
import { Keypair } from "@solana/web3.js";
import {
  BIP39_TEST_MNEMONIC,
  evmAddressFromMnemonic,
  btcAddressFromMnemonic,
  solanaSeedFromMnemonic,
} from "../src/lib/gasWalletFromMnemonic.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/gas-wallet-verification.json");

const EVM_CHAINS = [
  { id: "ethereum", chain: mainnet, rpc: "https://ethereum.publicnode.com" },
  { id: "polygon", chain: polygon, rpc: "https://polygon-bor.publicnode.com" },
  { id: "arbitrum", chain: arbitrum, rpc: "https://arbitrum-one.publicnode.com" },
  { id: "optimism", chain: optimism, rpc: "https://optimism.publicnode.com" },
  { id: "base", chain: base, rpc: "https://base.publicnode.com" },
  { id: "bsc", chain: bsc, rpc: "https://bsc.publicnode.com" },
  { id: "avalanche", chain: avalanche, rpc: "https://avalanche-c-chain.publicnode.com" },
  { id: "zksync", chain: zkSync, rpc: "https://mainnet.era.zksync.io" },
];

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq < 0) continue;
    const key = t.slice(0, eq);
    let val = t.slice(eq + 1);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).replace(/\\"/g, '"');
    }
    out[key] = val;
  }
  return out;
}

async function btcStats(address) {
  const res = await fetch(`https://blockstream.info/api/address/${address}`);
  if (!res.ok) return null;
  const j = await res.json();
  return {
    btc: (j.chain_stats.funded_txo_sum - j.chain_stats.spent_txo_sum) / 1e8,
    txCount: j.chain_stats.tx_count,
  };
}

async function main() {
  const env = {
    ...loadEnvFile(join(ROOT, ".env")),
    ...loadEnvFile(join(ROOT, ".env.chronoloan")),
    ...process.env,
  };

  const mnemonic = env.GAS_WALLET_MNEMONIC ?? BIP39_TEST_MNEMONIC;
  const evmAddress = evmAddressFromMnemonic(mnemonic);
  const btcAddress = btcAddressFromMnemonic(mnemonic);
  const solKp = Keypair.fromSeed(solanaSeedFromMnemonic(mnemonic));
  const solAddress = solKp.publicKey.toBase58();

  const evmBalances = [];
  for (const { id, chain, rpc } of EVM_CHAINS) {
    try {
      const client = createPublicClient({ chain, transport: http(rpc) });
      const wei = await client.getBalance({ address: evmAddress });
      evmBalances.push({
        chain: id,
        address: evmAddress,
        eth: Number(formatEther(wei)),
        wei: wei.toString(),
      });
    } catch (e) {
      evmBalances.push({ chain: id, address: evmAddress, error: String(e) });
    }
  }

  const solRes = await fetch("https://api.mainnet-beta.solana.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getBalance",
      params: [solAddress],
    }),
  });
  const solJson = await solRes.json();
  const solLamports = solJson.result?.value ?? 0;

  const btc = await btcStats(btcAddress);
  const totalEvmEth = evmBalances.reduce((s, b) => s + (b.eth ?? 0), 0);

  const artifact = {
    kind: "gas-wallet-verification",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    isBip39PublicTestVector: mnemonic.trim() === BIP39_TEST_MNEMONIC,
    evm: { path: "m/44'/60'/0'/0/0", address: evmAddress, chains: evmBalances, totalEth: totalEvmEth },
    btc: { path: "m/84'/0'/0'/0/0", address: btcAddress, ...btc },
    solana: {
      path: "m/44'/501'/0'/0'",
      address: solAddress,
      sol: solLamports / 1e9,
    },
    canFundMainnetGas: totalEvmEth > 0.0001 || (btc?.btc ?? 0) > 0.00001 || solLamports > 5_000_000,
    honesty: {
      mnemonicNotInArtifact: true,
      testVectorIsPublicDoNotUseForRealFunds: mnemonic.trim() === BIP39_TEST_MNEMONIC,
      preferFundedExportWallet: "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5 when GAS_EXPORT_PRIVATE_KEY set",
    },
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("GAS WALLET · multi-chain verify");
  console.log(`EVM · ${evmAddress} · total ~${totalEvmEth} ETH-equivalent`);
  console.log(`BTC · ${btcAddress} · ${btc?.btc ?? 0} BTC`);
  console.log(`SOL · ${solAddress} · ${solLamports / 1e9} SOL`);
  console.log(`canFundMainnetGas · ${artifact.canFundMainnetGas}`);
  console.log(`artifact · ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
