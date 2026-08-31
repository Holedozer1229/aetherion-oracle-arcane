#!/usr/bin/env node
/**
 * Generate Founder Bootstrap Card artifact — personalized seed instructions.
 *   npm run founder:bootstrap
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { loadProjectEnv, projectEnvKeyPresent } from "./lib/load-project-env.mjs";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import {
  buildFounderBootstrapCard,
  serializeFounderBootstrapCard,
  FOUNDER_BOOTSTRAP_PATH,
} from "../src/lib/founderBootstrap.ts";

loadProjectEnv();

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", FOUNDER_BOOTSTRAP_PATH.replace(/^\//, ""));
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

async function main() {
  let operatorAddress = SOLANA_DERIVED_EVM;
  let signerPresent = false;
  let signerIsVault = false;

  try {
    const key = resolveBridgeKey();
    if (key?.address) {
      operatorAddress = key.address;
      signerPresent = true;
      signerIsVault = key.matchesTreasureVault;
    }
  } catch {
    /* no key */
  }

  const client = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-founder-bootstrap/1" } } }),
  });

  const operatorL1Wei = await client.getBalance({ address: operatorAddress });

  const card = buildFounderBootstrapCard({
    operatorL1Wei,
    signerPresent,
    signerIsVault,
    treasureKeyPresent: projectEnvKeyPresent(),
  });

  writeFileSync(OUT, serializeFounderBootstrapCard(card));

  console.log(`Founder Bootstrap: ${card.verdict}`);
  console.log(`Operator: ${operatorAddress} · ${formatEther(operatorL1Wei)} ETH`);
  console.log(card.honestSummary);
  console.log(`Fund operator: ${card.deposits[0].address}`);
  console.log(`After seed: ${card.afterSeedCommand}`);
  console.log(`Wrote ${OUT.replace(ROOT, ".")}`);
}

main().catch((err) => {
  console.error("founder-bootstrap crashed:", err?.message ?? err);
  process.exit(1);
});
