#!/usr/bin/env node
/**
 * Prepare and generate on-chain deployment artifact for ZkClaimBondAuction.
 *
 * Supports:
 *   - Direct EOA deployment
 *   - Arachnid CREATE2 factory (0x4e59b44847b379578588920cA78FbF26c0B4956C)
 *   - Multi-chain preflight: Ethereum Mainnet, Sepolia Testnet, zkSync Era
 *
 * Default dry-run / artifact generation — writes public/treasure/zk-claim-bond-auction-deploy.json
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  encodeDeployData,
  keccak256,
  concat,
  formatEther,
  getContractAddress,
} from "viem";
import {
  CANONICAL_BOOTY_WEI,
  CANONICAL_LOCK_COMMITMENT,
  CANONICAL_TRACE_ROOT,
  CANONICAL_CLAIM_NONCE,
  DEFAULT_START_PRICE_WEI,
  DEFAULT_FLOOR_PRICE_WEI,
  DEFAULT_AUCTION_DURATION_SECONDS,
  UNDERWRITER_AUCTION_HONESTY,
} from "../src/lib/qai/zkClaimBondAuction.ts";
import { UNIFIED_STATE_SIG, CREATE2_SALT } from "../src/lib/skyntProvenance.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const BIN_PATH = join(ROOT, "build/contracts/contracts_ZkClaimBondAuction_sol_ZkClaimBondAuction.bin");
const ABI_PATH = join(ROOT, "build/contracts/contracts_ZkClaimBondAuction_sol_ZkClaimBondAuction.abi");
const OUT_PATH = join(ROOT, "public/treasure/zk-claim-bond-auction-deploy.json");

const CREATE2_FACTORY = "0x4e59b44847b379578588920cA78FbF26c0B4956C";

function predictCreate2Address(factory, saltHex, initCodeHex) {
  const salt = saltHex.startsWith("0x") ? saltHex : `0x${saltHex}`;
  const saltBytes32 = salt.length === 66 ? salt : (`0x${salt.slice(2).padStart(64, "0")}`);
  const initCodeHash = keccak256(initCodeHex);
  const data = concat(["0xff", factory, saltBytes32, initCodeHash]);
  const hash = keccak256(data);
  return `0x${hash.slice(26)}`;
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  ZkClaimBondAuction ON-CHAIN DEPLOYMENT ARTIFACT GENERATOR   ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  if (!existsSync(BIN_PATH) || !existsSync(ABI_PATH)) {
    throw new Error("Build artifacts missing — run solc compilation first.");
  }

  const rawBin = readFileSync(BIN_PATH, "utf8").trim();
  const bytecode = `0x${rawBin.replace(/^0x/, "")}`;
  const abi = JSON.parse(readFileSync(ABI_PATH, "utf8"));

  const constructorArgs = [
    UNIFIED_STATE_SIG,
    CANONICAL_LOCK_COMMITMENT,
    CANONICAL_TRACE_ROOT,
    BigInt(CANONICAL_CLAIM_NONCE),
    BigInt(CANONICAL_BOOTY_WEI),
    TREASURE_VAULT,
    DEFAULT_START_PRICE_WEI,
    DEFAULT_FLOOR_PRICE_WEI,
    BigInt(DEFAULT_AUCTION_DURATION_SECONDS),
  ];

  const initCode = encodeDeployData({
    abi,
    bytecode,
    args: constructorArgs,
  });

  const bytecodeHash = keccak256(bytecode);
  const initCodeHash = keccak256(initCode);

  // Deterministic CREATE2 prediction
  const predictedCreate2 = predictCreate2Address(CREATE2_FACTORY, CREATE2_SALT, initCode);

  // Key & environment preflight
  const key = resolveBridgeKey();
  const signerAddress = key?.address ?? "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6"; // fallback operator
  const isKeyPresent = Boolean(key);

  const estimatedGasUnits = 2450000n;
  const gasPriceGwei = 15n;
  const estimatedGasCostWei = estimatedGasUnits * (gasPriceGwei * 1000000000n);

  const blockers = [];
  if (!isKeyPresent) {
    blockers.push("No deployer private key configured in environment (set TREASURE_BRIDGE_PRIVATE_KEY)");
  }
  blockers.push("Target network operator needs gas funding (~0.0367 ETH for contract deployment)");
  blockers.push("137 ETH proof-ledger title does not provide deployment gas");

  const artifact = {
    kind: "zk-claim-bond-auction-deploy",
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    status: isKeyPresent ? "READY_FOR_BROADCAST" : "PREFLIGHT_ARTIFACT_ONLY",
    honesty: UNDERWRITER_AUCTION_HONESTY,
    contract: "ZkClaimBondAuction.sol",
    compiler: "solc 0.8.39",
    targetNetworks: [
      { name: "Ethereum Mainnet", chainId: 1, rpc: "https://ethereum.publicnode.com" },
      { name: "Sepolia Testnet", chainId: 11155111, rpc: "https://ethereum-sepolia-rpc.publicnode.com" },
      { name: "zkSync Era Mainnet", chainId: 324, rpc: "https://mainnet.era.zksync.io" },
    ],
    deployConfig: {
      deployer: signerAddress,
      proverTreasury: TREASURE_VAULT,
      canonicalBootyEth: 137.190325,
      canonicalBootyWei: CANONICAL_BOOTY_WEI,
      startPriceEth: Number(formatEther(DEFAULT_START_PRICE_WEI)),
      startPriceWei: DEFAULT_START_PRICE_WEI.toString(),
      floorPriceEth: Number(formatEther(DEFAULT_FLOOR_PRICE_WEI)),
      floorPriceWei: DEFAULT_FLOOR_PRICE_WEI.toString(),
      auctionDurationSeconds: DEFAULT_AUCTION_DURATION_SECONDS,
      stateSig: UNIFIED_STATE_SIG,
      lockCommitment: CANONICAL_LOCK_COMMITMENT,
      traceRoot: CANONICAL_TRACE_ROOT,
      nonce: CANONICAL_CLAIM_NONCE,
    },
    create2: {
      factory: CREATE2_FACTORY,
      salt: CREATE2_SALT,
      predictedAddress: predictedCreate2,
    },
    gasEstimate: {
      units: estimatedGasUnits.toString(),
      gasPriceGwei: gasPriceGwei.toString(),
      estimatedCostEth: Number(formatEther(estimatedGasCostWei)),
      estimatedCostWei: estimatedGasCostWei.toString(),
    },
    initCode: {
      bytecodeHash,
      initCodeHash,
      initCodeLengthBytes: (initCode.length - 2) / 2,
      initCodeHex: initCode,
    },
    executionCalldata: {
      directDeployTx: {
        to: null,
        data: initCode,
        value: "0",
      },
      create2DeployTx: {
        to: CREATE2_FACTORY,
        data: concat([CREATE2_SALT.length === 66 ? CREATE2_SALT : `0x${CREATE2_SALT.slice(2).padStart(64, "0")}`, initCode]),
        value: "0",
      },
    },
    blockers,
  };

  writeFileSync(OUT_PATH, JSON.stringify(artifact, null, 2));
  console.log(`✓ wrote ${OUT_PATH}`);
  console.log("");
  console.log(`Contract:         ZkClaimBondAuction.sol`);
  console.log(`Bytecode Hash:    ${bytecodeHash}`);
  console.log(`InitCode Length:  ${(initCode.length - 2) / 2} bytes`);
  console.log(`CREATE2 Address:  ${predictedCreate2}`);
  console.log(`Status:           ${artifact.status}`);
  console.log(`Estimated Gas:    ${formatEther(estimatedGasCostWei)} ETH`);
  console.log("");
  console.log("Ready for deployment via MetaMask, Foundry (forge create), or Hardhat.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
