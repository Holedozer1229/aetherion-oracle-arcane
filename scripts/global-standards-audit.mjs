#!/usr/bin/env node
/**
 * Global standards audit — catalog EIPs/BIPs/EINs across bridge, deploy, claim, chipset.
 *
 *   npm run standards:audit
 *   STANDARDS_AUDIT_LIVE=1 — probe mainnet operator balance + bridge code
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, formatEther, http } from "viem";
import { mainnet } from "viem/chains";
import { loadProjectEnv } from "./lib/load-project-env.mjs";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import {
  GLOBAL_STANDARDS_ARTIFACT_PATH,
  buildGlobalStandardsAudit,
  buildGlobalStandardsMetadata,
} from "../src/lib/globalStandardsRegistry.ts";
import { AETHERION_DEPLOY_ARTIFACT_PATH } from "../src/lib/aetherionBridge.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", GLOBAL_STANDARDS_ARTIFACT_PATH.replace(/^\//, ""));
const DEPLOY_ARTIFACT = join(ROOT, "public", AETHERION_DEPLOY_ARTIFACT_PATH.replace(/^\//, ""));
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const LIVE = process.env.STANDARDS_AUDIT_LIVE === "1";

loadProjectEnv();

async function main() {
  const pk = resolveBridgeKey();
  let operatorFunded = false;
  let bridgeDeployed = false;
  let bridgeAddress = null;

  if (existsSync(DEPLOY_ARTIFACT)) {
    const deploy = JSON.parse(readFileSync(DEPLOY_ARTIFACT, "utf8"));
    bridgeAddress = deploy.bridgeAddress;
    bridgeDeployed = deploy.status === "DEPLOYED" && !!bridgeAddress;
  }

  const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC) });

  if (LIVE && pk) {
    const bal = await ethClient.getBalance({ address: pk.address });
    operatorFunded = bal > 0n;
    console.log(`Operator ${pk.address}: ${formatEther(bal)} ETH (${pk.source})`);
  }

  if (LIVE && bridgeAddress) {
    const code = await ethClient.getCode({ address: bridgeAddress });
    bridgeDeployed = !!code && code !== "0x";
    console.log(`Bridge ${bridgeAddress}: code ${bridgeDeployed ? "present" : "absent"}`);
  }

  const audit = buildGlobalStandardsAudit({
    bridgeDeployed,
    operatorKeyPresent: !!pk,
    operatorFunded: pk ? operatorFunded : false,
  });

  const metadata = buildGlobalStandardsMetadata({
    verifyingContract: bridgeAddress,
  });

  const artifact = {
    ...audit,
    ...metadata,
    operator: pk
      ? { address: pk.address, source: pk.source, funded: operatorFunded }
      : null,
    bridgeAddress,
    liveProbe: LIVE,
  };

  writeFileSync(OUT, JSON.stringify(artifact, null, 2));

  console.log("");
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  GLOBAL STANDARDS AUDIT — EIPs · BIPs · EIN                   ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`Verdict:       ${audit.verdict}`);
  console.log(`Active:        ${audit.activeCount}/${audit.totalCount}`);
  console.log(`EIPs:          ${audit.eips.join(", ")}`);
  console.log(`BIPs:          ${audit.bips.join(", ")}`);
  console.log(`EIN status:    ${audit.ein.einStatus} (${audit.ein.name})`);
  console.log(`Artifact:      public${GLOBAL_STANDARDS_ARTIFACT_PATH}`);
  if (audit.blockers.length) {
    console.log("");
    console.log("Blockers:");
    for (const b of audit.blockers) console.log(`  • ${b}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
