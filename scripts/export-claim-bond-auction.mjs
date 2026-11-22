#!/usr/bin/env node
/**
 * Export ZK Claim-Bond Auction artifact & underwriter draft template.
 *
 * Writes public/treasure/zk-claim-bond-auction.json
 */

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildZkClaimBondArtifact, generateZkClaimBondDraft, ZK_CLAIM_BOND_AUCTION_PATH } from "../src/lib/qai/zkClaimBondAuction.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT_PATH = join(ROOT, "public", "treasure", "zk-claim-bond-auction.json");
const DRAFT_PATH = join(ROOT, "public", "treasure", "zk-claim-bond-draft.json");

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║  ZK CLAIM-BOND & UNDERWRITER AUCTION EXPORT                   ║");
console.log("╚══════════════════════════════════════════════════════════════╝");
console.log("");

const artifact = buildZkClaimBondArtifact();
writeFileSync(OUT_PATH, JSON.stringify(artifact, null, 2));
console.log(`✓ wrote ${ZK_CLAIM_BOND_AUCTION_PATH}`);
console.log(`  Clearing price: ${artifact.currentClearingPriceEth} ETH (Discount: ${(artifact.currentDiscountBps / 100).toFixed(2)}%)`);
console.log(`  Effective yield for underwriter: ${artifact.currentYieldPercent.toFixed(2)}%`);

// Also export a local downloadable underwriter draft template
const sampleUnderwriter = "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A";
const draft = generateZkClaimBondDraft({ underwriterAddress: sampleUnderwriter });
writeFileSync(DRAFT_PATH, JSON.stringify(draft, null, 2));
console.log(`✓ wrote /treasure/zk-claim-bond-draft.json (status: ${draft.status})`);
console.log("");
console.log("Draft prepared as local downloadable JSON; no on-chain broadcast has occurred.");
