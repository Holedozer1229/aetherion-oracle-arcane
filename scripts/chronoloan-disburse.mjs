#!/usr/bin/env node
/**
 * Chronoloan disbursement rails — build attestation broadcast + claim calldata.
 *
 *   npm run chronoloan:disburse              (dry-run)
 *   CHRONOLOAN_DISBURSE_LIVE=1 npm run chronoloan:disburse   (live broadcast if funded)
 *
 * Binds chronoloan-btc500-evidence.json → EIP-712 sign → registerAttestation on L1.
 * FAIL_CLOSED without keys/gas — saves mempool-ready signed payload in artifact.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  getContractAddress,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { CHRONOLOAN_BTC500_PATH } from "../src/lib/qai/chronoloanBtc500.ts";
import {
  buildChronoloanDisbursementRails,
  chronoloanDisbursementTraceLines,
  CHRONOLOAN_DISBURSEMENT_RAILS_PATH,
  CHRONOLOAN_REGISTRY_ABI,
  CHRONOLOAN_REGISTRY_BYTECODE_PATH,
  encodeRegisterAttestationCalldata,
  predictChronoloanRegistryAddress,
  serializeChronoloanDisbursementRails,
  bindAetherionClaimCalldata,
} from "../src/lib/qai/chronoloanDisbursement.ts";
import { ethereumRpc } from "../src/lib/mainnetRpc.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { padHex } from "viem";
import { CREATE2_SALT } from "../src/lib/skyntProvenance.ts";
import { encodeCreate2FactoryCall } from "../src/lib/bootyInject.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const EVIDENCE_PATH = join(ROOT, "public", CHRONOLOAN_BTC500_PATH.replace(/^\//, ""));
const OUT = join(ROOT, "public", CHRONOLOAN_DISBURSEMENT_RAILS_PATH.replace(/^\//, ""));
const CLAIM_PATH = join(ROOT, "public/treasure/zkstarknet-mainnet-claim.json");
const STARK_PATH = join(ROOT, "public/treasure/stark-bridge-claim-1814332222_88b0.json");
const BYTECODE_PATH = join(ROOT, CHRONOLOAN_REGISTRY_BYTECODE_PATH);
const LIVE = process.env.CHRONOLOAN_DISBURSE_LIVE === "1" || process.env.BROADCAST === "1";
const RPC = ethereumRpc();

function ensureEvidence() {
  if (existsSync(EVIDENCE_PATH)) return;
  console.log("==> Evidence missing — running chronoloan:btc500…");
  execSync("npm run chronoloan:btc500", { cwd: ROOT, stdio: "inherit" });
}

function ensureBytecode() {
  if (existsSync(BYTECODE_PATH)) return readFileSync(BYTECODE_PATH, "utf8").trim();
  console.log("==> Compiling ChronoloanDisbursementRegistry…");
  execSync(
    "npx --yes solc@0.8.20 --bin --abi contracts/ChronoloanDisbursementRegistry.sol -o build/contracts",
    { cwd: ROOT, stdio: "inherit" },
  );
  return readFileSync(BYTECODE_PATH, "utf8").trim();
}

function loadBridgeCalldata() {
  try {
    const stark = JSON.parse(readFileSync(STARK_PATH, "utf8"));
    return bindAetherionClaimCalldata({
      lockCommitment: stark.lock.commitment.startsWith("0x") ? stark.lock.commitment : `0x${stark.lock.commitment}`,
      nonce: BigInt(stark.vaa.nonce),
      stateSig: stark.stateSig.startsWith("0x") ? stark.stateSig : `0x${stark.stateSig}`,
      traceRoot: stark.starkProof.traceRoot.startsWith("0x") ? stark.starkProof.traceRoot : `0x${stark.starkProof.traceRoot}`,
    });
  } catch {
    if (existsSync(CLAIM_PATH)) {
      const claim = JSON.parse(readFileSync(CLAIM_PATH, "utf8"));
      return claim.mainnetClaim?.calldata ?? null;
    }
    return null;
  }
}

async function checkAttestationOnChain(client, registry, attestationRoot) {
  if (!registry) return false;
  try {
    const code = await client.getBytecode({ address: registry });
    if (!code || code === "0x") return false;
    const attested = await client.readContract({
      address: registry,
      abi: CHRONOLOAN_REGISTRY_ABI,
      functionName: "isAttested",
      args: [attestationRoot],
    });
    return Boolean(attested);
  } catch {
    return false;
  }
}

async function getRegistryBalance(client, registry) {
  if (!registry) return 0n;
  try {
    const code = await client.getBytecode({ address: registry });
    if (!code || code === "0x") return 0n;
    return await client.readContract({
      address: registry,
      abi: CHRONOLOAN_REGISTRY_ABI,
      functionName: "contractBalance",
    });
  } catch {
    return 0n;
  }
}

async function main() {
  ensureEvidence();
  const evidence = JSON.parse(readFileSync(EVIDENCE_PATH, "utf8"));

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN DISBURSEMENT RAILS — attestation broadcast         ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode:       ${LIVE ? "LIVE" : "dry-run"}`);
  console.log(`Evidence:   ${evidence.verdict} · notDisbursed=${evidence.honesty?.notDisbursed ?? true}`);
  console.log(`Root:       ${evidence.attestationRoot?.slice(0, 22)}…`);
  console.log("");

  if (evidence.verdict !== "EVIDENCE_VERIFIED") {
    console.log("⊘ Evidence not EVIDENCE_VERIFIED — fail closed.");
    process.exit(1);
  }

  const bytecodeRaw = ensureBytecode();
  const initCode = `0x${bytecodeRaw}`;
  const predictedRegistry = predictChronoloanRegistryAddress(initCode);

  const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const bridgeCalldata = loadBridgeCalldata();

  const vaultCode = await ethClient.getBytecode({ address: TREASURE_VAULT });
  const bridgeHasContract = Boolean(vaultCode && vaultCode !== "0x");

  let registryAddress = predictedRegistry;
  const deployedCode = await ethClient.getBytecode({ address: predictedRegistry });
  const registryDeployed = Boolean(deployedCode && deployedCode !== "0x");
  if (!registryDeployed) {
    console.log(`Registry:   predicted ${predictedRegistry} (not deployed — broadcast uses CREATE2 deploy or direct call)`);
  } else {
    console.log(`Registry:   ${predictedRegistry} (deployed)`);
  }

  let attestationOnChain = await checkAttestationOnChain(
    ethClient,
    registryDeployed ? registryAddress : null,
    evidence.attestationRoot,
  );
  let registryBalance = await getRegistryBalance(ethClient, registryDeployed ? registryAddress : null);

  const resolved = resolveBridgeKey();
  let operatorFunded = false;
  let signature = null;
  let broadcast = { status: LIVE ? "READY_TO_BROADCAST" : "DRY_RUN", blockers: [] };

  const calldata = encodeRegisterAttestationCalldata({
    attestationRoot: evidence.attestationRoot,
    loanCommitmentMerkleRoot: evidence.loanCommitmentMerkleRoot,
  });

  if (resolved) {
    const account = privateKeyToAccount(resolved.privateKey);
    const gasBal = await ethClient.getBalance({ address: account.address });
    operatorFunded = gasBal > 0n;
    console.log(`Signer:     ${account.address}`);
    console.log(`Gas L1:     ${formatEther(gasBal)} ETH`);

    const railsDraft = buildChronoloanDisbursementRails({
      evidence,
      mode: LIVE ? "live" : "dry-run",
      registryInitCode: initCode,
      registryAddress: registryDeployed ? registryAddress : predictedRegistry,
      bridgeClaimCalldata: bridgeCalldata,
      attestationOnChain,
      registryBalanceWei: registryBalance,
      bridgeHasContract,
      operatorFunded,
    });

    try {
      signature = await account.signTypedData({
        domain: railsDraft.attestationBroadcast.eip712.domain,
        types: railsDraft.attestationBroadcast.eip712.types,
        primaryType: "ChronoloanAttestation",
        message: {
          ...railsDraft.attestationBroadcast.eip712.message,
          nominalSatoshi: BigInt(railsDraft.attestationBroadcast.eip712.message.nominalSatoshi),
          proofLedgerWei: BigInt(railsDraft.attestationBroadcast.eip712.message.proofLedgerWei),
        },
      });
      console.log(`EIP-712:    signed ${signature.slice(0, 22)}…`);
    } catch (err) {
      console.log("⊘ EIP-712 sign failed:", err?.message ?? err);
      broadcast.blockers.push("EIP-712 signing failed");
    }

    if (LIVE && operatorFunded && !attestationOnChain) {
      const walletClient = createWalletClient({
        account,
        chain: mainnet,
        transport: http(RPC),
      });

      const targetRegistry = registryDeployed ? registryAddress : predictedRegistry;

      console.log("==> Attempting registerAttestation broadcast…");
      try {
        let txHash;
        if (registryDeployed) {
          txHash = await walletClient.writeContract({
            address: targetRegistry,
            abi: CHRONOLOAN_REGISTRY_ABI,
            functionName: "registerAttestation",
            args: [evidence.attestationRoot, evidence.loanCommitmentMerkleRoot],
          });
        } else {
          // Deploy via CREATE2 factory then register — or send calldata to predicted address after deploy
          // For honest fail-closed: attempt direct tx to predicted registry if code exists, else deploy inline
          const factory = "0x4e59b44847b379578588920cA78FbF26c0B4956C";
          const salt = padHex(CREATE2_SALT, { size: 32 });
          const deployData = encodeCreate2FactoryCall(initCode, salt);

          console.log("    Deploying registry via CREATE2…");
          const deployHash = await walletClient.sendTransaction({
            to: factory,
            data: deployData,
          });
          console.log(`    Deploy tx: ${deployHash}`);
          await ethClient.waitForTransactionReceipt({ hash: deployHash });

          registryAddress = getContractAddress({
            opcode: "CREATE2",
            from: factory,
            salt,
            bytecode: initCode,
          });
          console.log(`    Registry at: ${registryAddress}`);

          txHash = await walletClient.writeContract({
            address: registryAddress,
            abi: CHRONOLOAN_REGISTRY_ABI,
            functionName: "registerAttestation",
            args: [evidence.attestationRoot, evidence.loanCommitmentMerkleRoot],
          });
        }

        const receipt = await ethClient.waitForTransactionReceipt({ hash: txHash });
        broadcast = {
          status: "BROADCAST",
          txHash,
          broadcastAt: new Date().toISOString(),
          blockers: [],
        };
        attestationOnChain = receipt.status === "success";
        console.log(`    ✓ Attestation broadcast: ${txHash}`);
        console.log(`    https://etherscan.io/tx/${txHash}`);
      } catch (err) {
        const msg = err?.shortMessage ?? err?.message ?? String(err);
        console.log("    ⊘ Broadcast failed:", msg.slice(0, 240));
        broadcast = {
          status: "FAIL_CLOSED",
          blockers: [msg.slice(0, 240)],
        };

        // Save signed raw tx for user broadcast if possible
        try {
          const nonce = await ethClient.getTransactionCount({ address: account.address });
          const gasPrice = await ethClient.getGasPrice();
          const signedTx = await walletClient.signTransaction({
            to: registryDeployed ? registryAddress : predictedRegistry,
            data: calldata,
            gas: 120_000n,
            gasPrice,
            nonce,
            chainId: 1,
          });
          broadcast.signedTx = signedTx;
          console.log(`    Saved signed tx (${signedTx.slice(0, 22)}…) for manual broadcast`);
        } catch {
          /* signing tx also failed */
        }
      }
    } else if (LIVE && !operatorFunded) {
      broadcast = {
        status: "FAIL_CLOSED",
        blockers: ["Operator has 0 ETH on L1 — fund for gas."],
      };
      try {
        const account = privateKeyToAccount(resolved.privateKey);
        const walletClient = createWalletClient({ account, chain: mainnet, transport: http(RPC) });
        const nonce = await ethClient.getTransactionCount({ address: account.address });
        const gasPrice = await ethClient.getGasPrice();
        const signedTx = await walletClient.signTransaction({
          to: registryDeployed ? registryAddress : predictedRegistry,
          data: calldata,
          gas: 120_000n,
          gasPrice,
          nonce,
          chainId: 1,
        });
        broadcast.signedTx = signedTx;
        console.log("⊘ Unfunded — saved mempool-ready signed tx in artifact");
      } catch (err) {
        broadcast.blockers.push(`Signed tx failed: ${err?.message?.slice(0, 120) ?? "unknown"}`);
      }
    }
  } else {
    console.log("Signer:     (none — set TREASURE_BRIDGE_PRIVATE_KEY or Solana keypair)");
    broadcast.blockers.push("No signing key — load TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json");
  }

  const rails = buildChronoloanDisbursementRails({
    evidence,
    mode: LIVE ? "live" : "dry-run",
    registryInitCode: initCode,
    registryAddress: registryDeployed ? registryAddress : predictedRegistry,
    bridgeClaimCalldata: bridgeCalldata,
    attestationOnChain,
    registryBalanceWei: registryBalance,
    bridgeHasContract,
    operatorFunded,
    signature,
    broadcast,
  });

  writeFileSync(OUT, serializeChronoloanDisbursementRails(rails));

  console.log("");
  console.log(chronoloanDisbursementTraceLines(rails).join("\n"));
  console.log("");
  console.log(`Wrote ${OUT.replace(ROOT, ".")}`);
  console.log(`Surprise → /caduceus/speculative/chronoloan-btc500`);

  if (!statusOk(rails)) {
    process.exit(LIVE ? 1 : 0);
  }
}

function statusOk(rails) {
  return rails.verdict !== "FAIL_CLOSED" || rails.mode === "dry-run";
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
