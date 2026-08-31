#!/usr/bin/env node
/**
 * Transmutation 137 pipeline — grey-area orchestrated playbook.
 * Writes: public/treasure/transmutation-137.json
 *   npm run transmute:137
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  composeTransmutation137Async,
  summarizeTransmutation137,
} from "../src/lib/qai/transmutation137.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "public/treasure/transmutation-137.json");
const DEPLOY_ARTIFACT = join(ROOT, "public/treasure/aetherion-bridge-deploy.json");

function readBridgeStatus() {
  try {
    const j = JSON.parse(readFileSync(DEPLOY_ARTIFACT, "utf8"));
    const deployed = j?.status === "DEPLOYED" && j?.bridgeAddress;
    return { bridgeDeployed: Boolean(deployed), bridgeAddress: j?.bridgeAddress ?? null };
  } catch {
    return { bridgeDeployed: false, bridgeAddress: null };
  }
}

const bridge = readBridgeStatus();
const artifact = await composeTransmutation137Async({
  generatedAt: new Date().toISOString(),
  bridgeDeployed: bridge.bridgeDeployed,
  bridgeFunded: false,
  claimSucceeded: false,
  iouMinted: false,
  treasuryIntent: "external-treasury-deposit-required-honest-gate",
});

writeFileSync(OUT, JSON.stringify(artifact, null, 2) + "\n");

console.log(summarizeTransmutation137(artifact));
console.log(`==> ${OUT}`);
console.log(`==> verdict ${artifact.verdict}`);
console.log(`==> attestationBundleRoot ${artifact.attestationRoots.attestationBundleRoot}`);
console.log(`==> bridge deployed: ${bridge.bridgeDeployed}${bridge.bridgeAddress ? ` @ ${bridge.bridgeAddress}` : ""}`);
