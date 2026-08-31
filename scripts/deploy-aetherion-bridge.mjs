#!/usr/bin/env node
/**
 * Deploy AetherionBridge on Ethereum mainnet — wallet-signed or keyed, real gas only.
 *
 * Env (loaded via loadProjectEnv from .env):
 *   TREASURE_BRIDGE_PRIVATE_KEY — optional deploy signer (or Solana id.json via resolveBridgeKey)
 *   ETHEREUM_RPC — default publicnode
 *   DEPOSIT_WEI — optional ETH to depositLock after deploy
 *   AETHERION_CREATE2=1 — deploy via Arachnid CREATE2 factory (predictable address)
 *
 * Flags:
 *   --dry-run — preflight only, no broadcast (default when no key)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, formatEther, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { loadProjectEnv } from "./lib/load-project-env.mjs";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import {
  AETHERION_BRIDGE_ABI,
  AETHERION_BRIDGE_BYTECODE_PATH,
  AETHERION_DEPLOY_ARTIFACT_PATH,
  computeTetraAttestationRoot,
  defaultAetherionDeployArtifact,
  encodeAetherionClaimCalldata,
  encodeAetherionConstructor,
  encodeCreate2FactoryCall,
  encodeDepositLockCalldata,
  fetchTetraTipHash,
  predictAetherionBridgeAddress,
  ZERO_ATTESTATION,
  MIN_AETHERION_DEPLOY_GAS_WEI,
} from "../src/lib/aetherionBridge.ts";
import { buildGlobalStandardsAudit } from "../src/lib/globalStandardsRegistry.ts";

loadProjectEnv();

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const ETHEREUM_RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const STATUS_PATH = join(ROOT, "public/treasure/aetherion-bridge-deploy.json");
const STARK_PATH = join(ROOT, "public/treasure/stark-bridge-claim-1814332222_88b0.json");
const BYTECODE_PATH = join(ROOT, AETHERION_BRIDGE_BYTECODE_PATH);
const DRY_RUN = process.argv.includes("--dry-run") || process.env.AETHERION_DRY_RUN === "1";
const USE_CREATE2 = process.argv.includes("--create2") || process.env.AETHERION_CREATE2 === "1";
const CREATE2_FACTORY = "0x4e59b44847b379578588920cA78FbF26c0B4956C";

function loadBytecode() {
  if (!existsSync(BYTECODE_PATH)) {
    throw new Error(
      "Bytecode missing — run: npx solc@0.8.20 --bin contracts/AetherionBridge.sol -o build/contracts",
    );
  }
  const raw = readFileSync(BYTECODE_PATH, "utf8").trim();
  return `0x${raw.replace(/^0x/, "")}`;
}

function asBytes32(hex) {
  return hex.startsWith("0x") ? hex : `0x${hex}`;
}

async function resolveTetraRoot() {
  try {
    const tip = await fetchTetraTipHash();
    if (tip) return computeTetraAttestationRoot(tip);
  } catch {
    /* offline */
  }
  if (existsSync(join(ROOT, "public/treasure/tetra-pow.json"))) {
    const tetra = JSON.parse(readFileSync(join(ROOT, "public/treasure/tetra-pow.json"), "utf8"));
    if (tetra.tip?.hash) return computeTetraAttestationRoot(asBytes32(tetra.tip.hash));
  }
  return ZERO_ATTESTATION;
}

async function main() {
  const stark = JSON.parse(readFileSync(STARK_PATH, "utf8"));
  const stateSig = asBytes32(stark.stateSig);
  const lockCommitment = asBytes32(stark.lock.commitment);
  const traceRoot = asBytes32(stark.starkProof.traceRoot);
  const nonce = BigInt(stark.vaa.nonce);
  const defaultVault = stark.lock.l2Dest;
  const maxReleaseWei = BigInt(stark.lock.amountWei);
  const bytecode = loadBytecode();
  const tetraAttestationRoot = await resolveTetraRoot();

  const initCode = encodeAetherionConstructor(
    bytecode,
    stateSig,
    tetraAttestationRoot,
    defaultVault,
    maxReleaseWei,
  );
  const predictedCreate2 = predictAetherionBridgeAddress(initCode);

  const ethClient = createPublicClient({ chain: mainnet, transport: http(ETHEREUM_RPC) });

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  AETHERION BRIDGE — L1 deploy (real gas, no fake txs)          ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Vault:                ${defaultVault}`);
  console.log(`stateSig:             ${stateSig.slice(0, 18)}…`);
  console.log(`tetraAttestationRoot: ${tetraAttestationRoot.slice(0, 18)}…`);
  console.log(`maxReleaseWei:        ${formatEther(maxReleaseWei)} ETH (cap, not balance)`);
  console.log(`CREATE2 predicted:    ${predictedCreate2}`);
  console.log(`Mode:                 ${USE_CREATE2 ? "CREATE2 factory" : "CREATE (wallet nonce)"}`);
  console.log(`Dry-run:              ${DRY_RUN}`);
  console.log("");
  console.log("HONESTY: 137 ETH SKYNT proof-ledger does NOT fund this deploy or bridge balance.");
  console.log("");

  const pk = resolveBridgeKey();
  let estimatedDeployGasWei = null;

  if (pk) {
    const account = privateKeyToAccount(pk.privateKey);
    try {
      const gas = await ethClient.estimateGas({
        account: account.address,
        data: initCode,
      });
      estimatedDeployGasWei = gas.toString();
      const gasPrice = await ethClient.getGasPrice();
      const costWei = gas * gasPrice;
      console.log(`Gas estimate:  ${gas.toString()} units (~${formatEther(costWei)} ETH @ current gas price)`);
      console.log(`Min required:  ${formatEther(MIN_AETHERION_DEPLOY_GAS_WEI)} ETH (floor)`);
    } catch (err) {
      console.log(`Gas estimate:  unavailable (${(err?.message ?? String(err)).slice(0, 80)})`);
    }
  }

  const standardsAudit = buildGlobalStandardsAudit({
    bridgeDeployed: false,
    operatorKeyPresent: !!pk,
    operatorFunded: false,
  });

  if (!pk || DRY_RUN) {
    const blockers = pk
      ? ["Dry-run mode — pass --no-dry-run or unset AETHERION_DRY_RUN to broadcast"]
      : [
          "No signing key — set TREASURE_BRIDGE_PRIVATE_KEY in .env or connect wallet at /bridge/aetherion",
          "137 ETH is proof-ledger only until bridge is deployed + funded on L1.",
        ];
    if (estimatedDeployGasWei) {
      blockers.push(`Estimated deploy gas: ${estimatedDeployGasWei} units — fund signer with real L1 ETH`);
    }
    const artifact = defaultAetherionDeployArtifact({
      status: pk ? "DESIGNED_ONLY" : "FAIL_CLOSED",
      stateSig,
      tetraAttestationRoot,
      defaultVault,
      maxReleaseWei: maxReleaseWei.toString(),
      predictedCreate2,
      estimatedDeployGasWei,
      blockers,
    });
    writeFileSync(
      STATUS_PATH,
      JSON.stringify({ ...artifact, standardsAudit: { verdict: standardsAudit.verdict, blockers: standardsAudit.blockers } }, null, 2),
    );
    console.log("⊘ Preflight complete — no broadcast.");
    console.log(`  Artifact: public${AETHERION_DEPLOY_ARTIFACT_PATH}`);
    console.log(`  Standards: ${standardsAudit.verdict} (${standardsAudit.activeCount} active)`);
    console.log(`  UI deploy: /bridge/aetherion`);
    process.exit(pk && DRY_RUN ? 0 : 1);
  }

  const account = privateKeyToAccount(pk.privateKey);
  const signerBal = await ethClient.getBalance({ address: account.address });
  console.log(`Signer:     ${account.address} (from ${pk.source})`);
  console.log(`L1 balance: ${formatEther(signerBal)} ETH`);

  if (signerBal === 0n) {
    const artifact = defaultAetherionDeployArtifact({
      status: "FAIL_CLOSED",
      stateSig,
      tetraAttestationRoot,
      defaultVault,
      maxReleaseWei: maxReleaseWei.toString(),
      predictedCreate2,
      deployer: account.address,
      estimatedDeployGasWei,
      blockers: [
        `Fund ${account.address} with L1 ETH for gas (balance 0 ETH)`,
        estimatedDeployGasWei
          ? `Estimated deploy gas: ${estimatedDeployGasWei} units (~${formatEther(BigInt(estimatedDeployGasWei) * (await ethClient.getGasPrice()))} ETH)`
          : `Minimum floor: ${formatEther(MIN_AETHERION_DEPLOY_GAS_WEI)} ETH`,
        "137 ETH proof-ledger does NOT fund deploy.",
      ],
    });
    writeFileSync(
      STATUS_PATH,
      JSON.stringify(
        {
          ...artifact,
          standardsAudit: buildGlobalStandardsAudit({
            bridgeDeployed: false,
            operatorKeyPresent: true,
            operatorFunded: false,
          }),
        },
        null,
        2,
      ),
    );
    console.log("⚠ Signer has 0 ETH — fund for gas before deploy.");
    process.exit(1);
  }

  const walletClient = createWalletClient({
    account,
    chain: mainnet,
    transport: http(ETHEREUM_RPC),
  });

  let deployHash;
  let bridgeAddress;

  if (USE_CREATE2) {
    const factoryData = encodeCreate2FactoryCall(initCode);
    deployHash = await walletClient.sendTransaction({
      to: CREATE2_FACTORY,
      data: factoryData,
    });
    console.log(`==> CREATE2 deploy via factory…`);
    bridgeAddress = predictedCreate2;
  } else {
    deployHash = await walletClient.sendTransaction({ data: initCode });
    console.log(`==> CREATE deploy…`);
  }

  console.log(`    Tx: ${deployHash}`);
  const receipt = await ethClient.waitForTransactionReceipt({ hash: deployHash });

  if (!USE_CREATE2) {
    bridgeAddress = receipt.contractAddress;
  }

  if (!bridgeAddress) {
    console.error("Deploy failed — no contract address");
    process.exit(1);
  }

  console.log(`    ✓ Bridge: ${bridgeAddress}`);
  console.log(`    https://etherscan.io/address/${bridgeAddress}`);

  const depositWei = process.env.DEPOSIT_WEI ? BigInt(process.env.DEPOSIT_WEI) : 0n;
  if (depositWei > 0n) {
    const depData = encodeDepositLockCalldata(lockCommitment, defaultVault);
    const depHash = await walletClient.sendTransaction({
      to: bridgeAddress,
      data: depData,
      value: depositWei,
    });
    await ethClient.waitForTransactionReceipt({ hash: depHash });
    console.log(`    ✓ depositLock ${formatEther(depositWei)} ETH → ${depHash}`);
  }

  const bridgeBal = await ethClient.readContract({
    address: bridgeAddress,
    abi: AETHERION_BRIDGE_ABI,
    functionName: "contractBalance",
  });
  console.log(`Bridge balance: ${formatEther(bridgeBal)} ETH`);

  const claimCalldata = encodeAetherionClaimCalldata({
    lockCommitment,
    nonce,
    stateSig,
    traceRoot,
    tetraAttestation: tetraAttestationRoot,
  });

  console.log("==> Simulating claimStarkProof…");
  try {
    await ethClient.simulateContract({
      account: account.address,
      address: bridgeAddress,
      abi: AETHERION_BRIDGE_ABI,
      functionName: "claimStarkProof",
      args: [lockCommitment, nonce, stateSig, traceRoot, tetraAttestationRoot],
      value: 0n,
    });
    console.log("    ✓ Simulation passed");
  } catch (err) {
    console.log("    ⊘ Simulation:", (err?.shortMessage ?? err?.message ?? String(err)).slice(0, 120));
  }

  const artifact = defaultAetherionDeployArtifact({
    updatedAt: new Date().toISOString(),
    status: "DEPLOYED",
    deployer: account.address,
    bridgeAddress,
    deployTxHash: deployHash,
    deployMode: USE_CREATE2 ? "CREATE2" : "CREATE",
    stateSig,
    tetraAttestationRoot,
    defaultVault,
    maxReleaseWei: maxReleaseWei.toString(),
    predictedCreate2,
    blockers:
      bridgeBal === 0n
        ? [`Fund bridge via depositLock or send ETH to ${bridgeAddress}`]
        : [],
    zkClaim: {
      pipelinePath: "/treasure/zk-claim-pipeline.json",
      claimFunction: "claimStarkProof",
      note: `Claim calldata ready — contract ${bridgeAddress}`,
      submitDryRun: "npm run bridge:aetherion:deploy -- --dry-run",
      submitLive: "AETHERION_BRIDGE=1 ZK_CLAIM_LIVE=1 npm run zk:submit",
    },
  });

  writeFileSync(
    STATUS_PATH,
    JSON.stringify(
      {
        ...artifact,
        claimCalldataPreview: claimCalldata,
        standardsAudit: buildGlobalStandardsAudit({
          bridgeDeployed: true,
          operatorKeyPresent: true,
          operatorFunded: signerBal > 0n,
        }),
      },
      null,
      2,
    ),
  );

  console.log("");
  console.log(`Artifact: public${AETHERION_DEPLOY_ARTIFACT_PATH}`);
  if (bridgeBal === 0n) {
    console.log("⊘ Bridge unfunded — claim would release 0 ETH until real L1 deposit.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
