#!/usr/bin/env node
/**
 * Direct Ethereum Mainnet / Testnet Deployment Executor for ZkClaimBondAuction.sol.
 *
 * Preflight checks:
 * 1. Checks RPC connectivity.
 * 2. Checks deployer private key (TREASURE_BRIDGE_PRIVATE_KEY).
 * 3. Checks deployer ETH balance vs estimated deployment gas (~0.03675 ETH).
 * 4. If funded, broadcasts CREATE2 or direct deployment transaction.
 * 5. If blocked, outputs exact blocker details and copy-paste CLI commands (Foundry / Cast / MetaMask).
 */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  keccak256,
} from "viem";
import { mainnet, sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DEPLOY_ARTIFACT_PATH = join(ROOT, "public/treasure/zk-claim-bond-auction-deploy.json");

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  ZkClaimBondAuction MAINNET DEPLOYMENT ENGINE                ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  if (!existsSync(DEPLOY_ARTIFACT_PATH)) {
    console.error("❌ Deployment artifact missing. Run 'npm run claim:bond:deploy' first.");
    process.exit(1);
  }

  const deployData = JSON.parse(readFileSync(DEPLOY_ARTIFACT_PATH, "utf8"));
  const initCode = deployData.initCode.initCodeHex;
  const targetChain = process.env.CHAIN_NAME === "sepolia" ? sepolia : mainnet;
  const rpcUrl = process.env.ETH_RPC_URL || (targetChain.id === 1 ? "https://ethereum.publicnode.com" : "https://ethereum-sepolia-rpc.publicnode.com");

  console.log(`Target Network:   ${targetChain.name} (Chain ID: ${targetChain.id})`);
  console.log(`RPC Endpoint:     ${rpcUrl}`);
  console.log(`Contract:         ${deployData.contract}`);
  console.log(`CREATE2 Address:  ${deployData.create2.predictedAddress}`);
  console.log(`Estimated Gas:    ${deployData.gasEstimate.estimatedCostEth} ETH (${deployData.gasEstimate.units} gas units)`);
  console.log("");

  const publicClient = createPublicClient({
    chain: targetChain,
    transport: http(rpcUrl),
  });

  // Verify RPC connectivity
  let blockNumber;
  try {
    blockNumber = await publicClient.getBlockNumber();
    console.log(`✓ RPC connected — latest block: #${blockNumber}`);
  } catch (err) {
    console.error(`❌ RPC connection failed: ${err.message}`);
    process.exit(1);
  }

  // Preflight deployer account
  const keyObj = resolveBridgeKey();
  if (!keyObj || !keyObj.privateKey) {
    console.log("");
    console.log("════════════════════════════════════════════════════════════════");
    console.log("🛑 DEPLOYMENT PREFLIGHT BLOCKER: NO DEPLOYER KEY CONFIGURED");
    console.log("════════════════════════════════════════════════════════════════");
    console.log("Cannot broadcast transaction to Mainnet without a signing key.");
    console.log("");
    console.log("To broadcast directly via script, set your funded deployer private key:");
    console.log("  $env:TREASURE_BRIDGE_PRIVATE_KEY=\"0x...\"");
    console.log("  npm run deploy:mainnet:live");
    console.log("");
    console.log("Alternatively, deploy via Foundry (Cast):");
    console.log(`  cast send --rpc-url ${rpcUrl} --private-key <KEY> --create ${initCode}`);
    console.log("");
    console.log("Or deploy via CREATE2 Factory (0x4e59b44847b379578588920cA78FbF26c0B4956C):");
    console.log(`  cast send 0x4e59b44847b379578588920cA78FbF26c0B4956C ${deployData.executionCalldata.create2DeployTx.data} --rpc-url ${rpcUrl} --private-key <KEY>`);
    console.log("");
    process.exit(2);
  }

  const account = privateKeyToAccount(keyObj.privateKey);
  const balanceWei = await publicClient.getBalance({ address: account.address });
  const balanceEth = formatEther(balanceWei);
  console.log(`Deployer Address: ${account.address}`);
  console.log(`Deployer Balance: ${balanceEth} ETH`);

  const minRequiredGasWei = BigInt(deployData.gasEstimate.estimatedCostWei);
  if (balanceWei < minRequiredGasWei) {
    console.log("");
    console.log("════════════════════════════════════════════════════════════════");
    console.log("🛑 DEPLOYMENT PREFLIGHT BLOCKER: INSUFFICIENT ETH FOR GAS");
    console.log("════════════════════════════════════════════════════════════════");
    console.log(`Address:         ${account.address}`);
    console.log(`Current Balance: ${balanceEth} ETH`);
    console.log(`Required Gas:    ~${deployData.gasEstimate.estimatedCostEth} ETH`);
    console.log(`Shortfall:       ~${formatEther(minRequiredGasWei - balanceWei)} ETH`);
    console.log("");
    console.log("The 137.19 ETH proof-ledger title cannot pay network gas fees.");
    console.log(`Please fund ${account.address} with at least ${deployData.gasEstimate.estimatedCostEth} ETH on ${targetChain.name}.`);
    console.log("");
    process.exit(3);
  }

  // Live broadcast
  console.log("");
  console.log("⚡ Executing live deployment transaction...");
  const walletClient = createWalletClient({
    account,
    chain: targetChain,
    transport: http(rpcUrl),
  });

  const hash = await walletClient.sendTransaction({
    to: null,
    data: initCode,
  });

  console.log(`✓ Deployment transaction broadcast!`);
  console.log(`  Tx Hash: ${hash}`);
  console.log(`  Etherscan: https://etherscan.io/tx/${hash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`✓ Contract confirmed in block #${receipt.blockNumber}`);
  console.log(`  Deployed Address: ${receipt.contractAddress}`);
}

main().catch((err) => {
  console.error("Execution error:", err.message);
  process.exit(1);
});
