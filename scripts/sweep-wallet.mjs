#!/usr/bin/env node
/**
 * Sweep all ETH from a wallet you own to a new address. Runs locally only.
 * The key is read from env and never printed.
 *
 *   SWEEP_PRIVATE_KEY=0x... SWEEP_FROM=0xA0BE... SWEEP_TO=0xNEW... node scripts/sweep-wallet.mjs
 *   add SWEEP_LIVE=1 to actually broadcast (dry-run by default)
 */
import { createPublicClient, createWalletClient, formatEther, http, isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";

const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const pk = process.env.SWEEP_PRIVATE_KEY;
const from = process.env.SWEEP_FROM;
const to = process.env.SWEEP_TO;
const live = process.env.SWEEP_LIVE === "1";

if (!pk || !from || !to) {
  console.error("Set SWEEP_PRIVATE_KEY, SWEEP_FROM and SWEEP_TO.");
  process.exit(1);
}
if (!isAddress(to)) {
  console.error("SWEEP_TO is not a valid address.");
  process.exit(1);
}

const account = privateKeyToAccount(pk.startsWith("0x") ? pk : `0x${pk}`);
if (account.address.toLowerCase() !== from.toLowerCase()) {
  console.error(`Key does not control ${from} — refusing to continue.`);
  process.exit(1);
}

const pub = createPublicClient({ chain: mainnet, transport: http(RPC) });
const wallet = createWalletClient({ account, chain: mainnet, transport: http(RPC) });

const balance = await pub.getBalance({ address: account.address });
const fees = await pub.estimateFeesPerGas();
const gas = 21_000n;
const maxFee = fees.maxFeePerGas * 2n;
const cost = gas * maxFee;
const value = balance - cost;

console.log(`From:    ${account.address}`);
console.log(`To:      ${to}`);
console.log(`Balance: ${formatEther(balance)} ETH`);
if (value <= 0n) {
  console.log("Balance too low to cover gas — nothing to sweep.");
  process.exit(0);
}
console.log(`Sending: ${formatEther(value)} ETH (gas reserve ${formatEther(cost)} ETH)`);

if (!live) {
  console.log("Dry run. Re-run with SWEEP_LIVE=1 to broadcast.");
  process.exit(0);
}

const hash = await wallet.sendTransaction({
  to,
  value,
  gas,
  maxFeePerGas: maxFee,
  maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
});
console.log(`Tx: https://etherscan.io/tx/${hash}`);
const receipt = await pub.waitForTransactionReceipt({ hash });
console.log(`Status: ${receipt.status}`);
