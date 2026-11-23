#!/usr/bin/env node
/**
 * Compile and deploy OctonionicDustToken (ODUST) via CREATE2.
 *
 * Preflight checks:
 * 1. Compiles contracts/OctonionicDustToken.sol with solc 0.8.19
 * 2. Predicts deterministic CREATE2 address via Arachnid singleton factory
 * 3. Estimates gas across Mainnet, Base, or Sepolia
 * 4. Outputs public/treasure/octonionic-dust-token-deploy.json manifest
 * 5. If DEPLOY_LIVE=1 and funded key provided, broadcasts transaction
 */

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  encodeDeployData,
  formatEther,
  http,
  keccak256,
  parseAbiParameters,
} from "viem";
import { mainnet, base, sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "build/contracts");
const TREASURE_OUT = join(ROOT, "public/treasure/octonionic-dust-token-deploy.json");

// Arachnid CREATE2 factory (standard on all EVM chains)
const CREATE2_FACTORY = "0x4e59b44847b379578588920cA78FbF26c0B4956C";
// Deterministic salt derived from canonical seed
const SALT_HEX = keccak256(Buffer.from("94758b37c7910483ac9858d4511251db:odust:v1"));

function compile() {
  mkdirSync(OUT_DIR, { recursive: true });
  console.log("Compiling contracts/OctonionicDustToken.sol...");
  execSync(
    "npx --yes solc@0.8.19 --bin --abi contracts/OctonionicDustToken.sol -o build/contracts",
    { cwd: ROOT, stdio: "inherit" }
  );
}

function predictCreate2Address(factory, salt, initCodeHash) {
  const parts = Buffer.concat([
    Buffer.from("ff", "hex"),
    Buffer.from(factory.slice(2).padStart(40, "0"), "hex"),
    Buffer.from(salt.slice(2).padStart(64, "0"), "hex"),
    Buffer.from(initCodeHash.slice(2), "hex"),
  ]);
  return "0x" + keccak256(parts).slice(26);
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  OCTONIONIC DUST TOKEN (ODUST) — MAINNET DEPLOYMENT ENGINE   ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  compile();

  let binPath = join(OUT_DIR, "contracts_OctonionicDustToken_sol_OctonionicDustToken.bin");
  let abiPath = join(OUT_DIR, "contracts_OctonionicDustToken_sol_OctonionicDustToken.abi");

  if (!existsSync(binPath)) binPath = join(OUT_DIR, "OctonionicDustToken.bin");
  if (!existsSync(abiPath)) abiPath = join(OUT_DIR, "OctonionicDustToken.abi");

  if (!existsSync(binPath) || !existsSync(abiPath)) {
    console.error("Compilation failed: artifacts missing.");
    process.exit(1);
  }

  const bytecode = ("0x" + readFileSync(binPath, "utf8").trim()).replace(/^0x0x/, "0x");
  const abi = JSON.parse(readFileSync(abiPath, "utf8"));

  // Initial recipient address (defaults to deployer / operator)
  let signer = null;
  try {
    signer = resolveBridgeKey();
  } catch {
    signer = null;
  }
  const initialHolder = signer?.address || "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";

  const constructorArgs = encodeAbiParameters(parseAbiParameters("address"), [initialHolder]);
  const initCode = bytecode + constructorArgs.slice(2);
  const initCodeHash = keccak256(initCode);
  const predictedAddress = predictCreate2Address(CREATE2_FACTORY, SALT_HEX, initCodeHash);

  // Network selection
  const chainName = (process.env.CHAIN_NAME || "base").toLowerCase();
  const targetChain = chainName === "mainnet" || chainName === "ethereum" ? mainnet : chainName === "sepolia" ? sepolia : base;
  const rpcUrl = process.env.RPC_URL || (
    targetChain.id === 1
      ? "https://ethereum.publicnode.com"
      : targetChain.id === 8453
      ? "https://base.publicnode.com"
      : "https://ethereum-sepolia-rpc.publicnode.com"
  );

  console.log(`Target Chain:      ${targetChain.name} (Chain ID: ${targetChain.id})`);
  console.log(`RPC Endpoint:      ${rpcUrl}`);
  console.log(`CREATE2 Factory:   ${CREATE2_FACTORY}`);
  console.log(`Salt:              ${SALT_HEX}`);
  console.log(`Predicted Address: ${predictedAddress}`);
  console.log(`Initial Holder:    ${initialHolder}\n`);

  const publicClient = createPublicClient({ chain: targetChain, transport: http(rpcUrl) });

  let factoryDeployed = false;
  let alreadyDeployed = false;
  let feeData = { maxFeePerGas: 30000000n, maxPriorityFeePerGas: 1000000n };

  try {
    const [factCode, predCode, fees] = await Promise.all([
      publicClient.getCode({ address: CREATE2_FACTORY }),
      publicClient.getCode({ address: predictedAddress }),
      publicClient.estimateFeesPerGas().catch(() => feeData),
    ]);
    factoryDeployed = factCode && factCode !== "0x";
    alreadyDeployed = predCode && predCode !== "0x";
    if (fees) feeData = fees;
    console.log(`✓ Factory live on ${targetChain.name}: ${factoryDeployed}`);
    console.log(`✓ Contract already deployed:    ${alreadyDeployed}`);
  } catch (err) {
    console.log(`⚠️ Network check warning: ${err.message}`);
  }

  const gasUnits = 850_000n;
  const gasPrice = feeData.maxFeePerGas || 1_000_000_000n;
  const estimatedCostWei = gasUnits * gasPrice;
  const estimatedCostEth = formatEther(estimatedCostWei);

  console.log(`Estimated Cost:    ~${estimatedCostEth} ${targetChain.nativeCurrency.symbol} (${gasUnits} gas)\n`);

  // Factory calldata = salt (32 bytes) + initCode
  const factoryTxData = SALT_HEX + initCode.slice(2);

  const manifest = {
    kind: "octonionic-dust-token-deploy",
    version: "1.0.0",
    token: {
      name: "Octonionic Dust",
      symbol: "ODUST",
      decimals: 8,
      totalSupply: "4685873028",
      formattedSupply: "46.85873028 ODUST",
      seedHex: "94758b37c7910483ac9858d4511251db",
      initialStateHash: "1e2102d3d74cef8a",
      method1DustSats: 2498834537,
      method2DustSats: 2187038491,
    },
    deployment: {
      chain: targetChain.name,
      chainId: targetChain.id,
      rpc: rpcUrl,
      create2Factory: CREATE2_FACTORY,
      salt: SALT_HEX,
      predictedAddress,
      alreadyDeployed,
      gasEstimate: {
        units: gasUnits.toString(),
        costWei: estimatedCostWei.toString(),
        costDisplay: `${estimatedCostEth} ${targetChain.nativeCurrency.symbol}`,
      },
      cliCommands: {
        castCreate2: `cast send ${CREATE2_FACTORY} ${factoryTxData} --rpc-url ${rpcUrl} --private-key <KEY>`,
        castDirect: `cast send --rpc-url ${rpcUrl} --private-key <KEY> --create ${initCode}`,
      },
    },
  };

  writeFileSync(TREASURE_OUT, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Wrote deployment manifest to ${TREASURE_OUT}\n`);

  const live = process.env.DEPLOY_LIVE === "1";
  if (!live) {
    console.log("================================================================");
    console.log("ℹ️  DRY-RUN MODE COMPLETE");
    console.log("================================================================");
    console.log("The token contract is compiled and the deterministic CREATE2 address");
    console.log(`is locked: ${predictedAddress}`);
    console.log("");
    console.log("To deploy live via Foundry Cast:");
    console.log(`  ${manifest.deployment.cliCommands.castCreate2}`);
    console.log("");
    console.log("To deploy live via this engine:");
    console.log("  $env:DEPLOY_LIVE=\"1\"");
    console.log("  $env:TREASURE_BRIDGE_PRIVATE_KEY=\"0x...\"");
    console.log("  node scripts/deploy-octonionic-token.mjs");
    return;
  }

  if (!signer || !signer.privateKey) {
    console.error("🛑 Live deploy requested (DEPLOY_LIVE=1) but no signing key found.");
    process.exit(1);
  }

  const account = privateKeyToAccount(signer.privateKey);
  const bal = await publicClient.getBalance({ address: account.address });
  if (bal < estimatedCostWei) {
    console.error(`🛑 Insufficient balance: ${formatEther(bal)} ETH, need ~${estimatedCostEth} ETH.`);
    process.exit(1);
  }

  console.log("Broadcasting CREATE2 deployment transaction...");
  const walletClient = createWalletClient({ account, chain: targetChain, transport: http(rpcUrl) });
  const hash = await walletClient.sendTransaction({
    to: CREATE2_FACTORY,
    data: factoryTxData,
    gas: gasUnits,
    maxFeePerGas: feeData.maxFeePerGas,
    maxPriorityFeePerGas: feeData.maxPriorityFeePerGas,
  });

  console.log(`✓ Broadcast successful! TXID: ${hash}`);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`✓ Confirmed in block #${receipt.blockNumber}! Status: ${receipt.status}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
