#!/usr/bin/env npx tsx
/**
 * Mainnet physics claim — attestation broadcast for ER=EPR wormhole experiment evidence.
 *
 *   npm run physics-claim:mainnet              (dry-run default)
 *   PHYSICS_CLAIM_LIVE=1 npm run physics-claim:mainnet   (live if funded)
 *
 * FAIL_CLOSED without TREASURE_BRIDGE_PRIVATE_KEY + operator L1 gas.
 * Attestation ≠ physics proof.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, formatEther, http } from "viem";
import { mainnet } from "viem/chains";
import { resolveBridgeKey } from "../src/lib/bridgeKeyResolver.ts";
import {
  buildPhysicsClaimAttestation,
  broadcastPhysicsClaimMainnet,
  isPhysicsClaimLive,
  PHYSICS_CLAIM_PATH,
  physicsClaimTraceLines,
  serializePhysicsClaimArtifact,
} from "../src/lib/qai/mainnetPhysicsClaim.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { ethereumRpc } from "../src/lib/mainnetRpc.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", PHYSICS_CLAIM_PATH.replace(/^\//, ""));
const LIVE = isPhysicsClaimLive();
const RPC = ethereumRpc();
const seed = process.env.SEED ?? "caduceus-er-epr-p2p";

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MAINNET PHYSICS CLAIM — attestation / evidence ledger           ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode:       ${LIVE ? "LIVE" : "dry-run"}`);
  console.log(`Seed:       ${seed}`);
  console.log(`Disclaimer: attestation ≠ peer-reviewed physics proof`);
  console.log("");

  const attestation = buildPhysicsClaimAttestation({ seed });
  console.log(`Evidence:   solved=${attestation.evidence.solved}`);
  console.log(`Root:       ${attestation.attestationRoot.slice(0, 22)}…`);
  console.log("");

  let privateKey: `0x${string}` | null = null;
  let operatorAddress = SOLANA_DERIVED_EVM as `0x${string}`;
  try {
    const key = resolveBridgeKey();
    if (key) {
      privateKey = key.privateKey;
      operatorAddress = key.address;
    }
  } catch {
    privateKey = null;
  }

  const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const operatorWei = await ethClient.getBalance({ address: operatorAddress });
  console.log(`Operator:   ${operatorAddress}`);
  console.log(`Gas L1:     ${formatEther(operatorWei)} ETH`);
  console.log("");

  const artifact = await broadcastPhysicsClaimMainnet(attestation, {
    live: LIVE,
    rpcUrl: RPC,
    privateKey,
    operatorAddress,
    getBalance: async () => operatorWei,
    getTransactionCount: async (addr) => ethClient.getTransactionCount({ address: addr }),
    getGasPrice: async () => ethClient.getGasPrice(),
  });

  writeFileSync(OUT, serializePhysicsClaimArtifact(artifact));

  console.log(physicsClaimTraceLines(artifact).join("\n"));
  console.log("");
  console.log(`Wrote ${OUT.replace(ROOT, ".")}`);

  if (LIVE && artifact.broadcast.status === "FAIL_CLOSED") {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("physics-claim crashed:", err?.message ?? err);
  process.exit(1);
});
