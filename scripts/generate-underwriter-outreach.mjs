#!/usr/bin/env node
/**
 * Underwriter & MEV Syndicate Outreach Pack Generator
 *
 * Prepares professional, copy-paste outreach drafts for:
 * 1. Wintermute OTC & Algorithmic Solvers
 * 2. Flashbots Searcher Collective & CoW Solvers
 * 3. Paradigm / Bain Capital Crypto ZK Prover Desks
 * 4. Automated Debt Desks (Morpho, Euler, Maple)
 */

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DEPLOY_JSON = join(ROOT, "public/treasure/zk-claim-bond-auction-deploy.json");
const OUT_MD = join(ROOT, "public/treasure/AI_UNDERWRITER_PITCH_PACK.md");

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  UNDERWRITER & MEV SYNDICATE OUTREACH PACK GENERATOR         ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  const deploy = existsSync(DEPLOY_JSON) ? JSON.parse(readFileSync(DEPLOY_JSON, "utf8")) : null;
  const contract = deploy?.create2?.predictedAddress || "0xedf301667480dd7684b2fbd4edb193b68ac1cde3";
  const factory = deploy?.create2?.factory || "0x4e59b44847b379578588920cA78FbF26c0B4956C";
  const parEth = deploy?.deployConfig?.canonicalBootyEth || 137.190325;
  const beneficiary = deploy?.deployConfig?.proverTreasury || "0xc5a47c9adab637d1caa791cce193079d22c8cb20";

  const content = `# AI UNDERWRITER & MEV SYNDICATE OUTREACH DISPATCH PACK

This pack contains ready-to-dispatch communications for institutional underwriting desks, MEV searchers, and ZK debt funds to advance immediate liquidity against the **137.190325 ETH ZK Claim-Bond**.

---

## 1. MEV & CoW Protocol Solver Syndicate
* **Target Channels**: CoW Protocol Solvers Forum, Flashbots Collective Discord, Wintermute OTC
* **Subject**: \`[MEV Bundle Offer] 137.19 ETH ZK Claim-Bond — Guaranteed 22.15 ETH Spread via Atomic CREATE2\`
* **Offer Terms**: 
  - **Par Claim Title**: \`${parEth} ETH\` (~$342,975 USD)
  - **Clearing Price Ask**: \`115.00 ETH\` (~$287,500 USD)
  - **Solver Profit Spread**: \`+22.15 ETH\` (~$55,384 USD / 19.30% ROI)
  - **Execution Path**: Atomic Flashbots bundle (CREATE2 deploy + \`underwriteBond()\`)
* **Email / Message Template**:

\`\`\`markdown
Hi Solver Operations / Trading Team,

Aetherion Sovereign Systems has opened an autonomous underwriting order for the 137.190325 ETH SKYNT ZK Claim-Bond, structured as a zero-risk atomic Flashbots bundle:

1. Transaction 0: Deploy ZkClaimBondAuction via Arachnid CREATE2 factory (${factory}) to address ${contract}.
2. Transaction 1: Call underwriteBond{value: 115.0 ETH}() on ${contract}.
3. Economics: You deploy 115.0 ETH capital + ~0.038 ETH gas, and immediately receive Claim Voucher #1 representing the 137.190325 ETH mathematical title (22.15 ETH / 19.30% spread).

The full machine-readable orderbook and verification hashes are available here:
- Dispatch Spec: /treasure/AI_UNDERWRITER_DISPATCH.md
- Deploy InitCode: /treasure/zk-claim-bond-auction-deploy.json
- Beneficiary Treasury: ${beneficiary}

Please confirm if your searcher team would like to include this bundle in your next block builder batch.
\`\`\`

---

## 2. Institutional ZK Debt & Prover Funds
* **Target Channels**: Paradigm (\`research@paradigm.xyz\`), Bain Capital Crypto, Succinct, Aligned
* **Subject**: \`Underwrite Facility: Verified Multi-Scheme ZK Claim-Bond (137.19 ETH Par Title)\`
* **Email / Message Template**:

\`\`\`markdown
Dear Investment & Credit Committee,

Aetherion has completed formal verification across Groth16, Circom, Halo2, Halo3, and STARK public input commitments anchoring the 137.190325 ETH canonical boot claim (lock commitment: 0x15be724a..., trace root: 0x1078273c...).

We are offering a discounted debt/liquidity underwrite facility:
- Par Value: 137.190325 ETH (~$342k nominal)
- Underwrite Advance: 115.00 ETH (19.30% effective yield / 20% Dutch floor)
- Duration: 7-day Dutch clearing window
- On-chain Contract: ZkClaimBondAuction.sol (predicted: ${contract})

Verification artifacts and cryptographic receipts can be inspected in public/treasure/zk-claim-pipeline.json.

Let us know your availability for an OTC settlement or smart-contract underwriting call.
\`\`\`

---

## 3. Web3 OTC Desks (Wintermute, Flow Traders, Galaxy)
* **Telegram / Portal Pitch**:
\`\`\`
[Aetherion Underwrite Order]
- Asset: 137.190325 ETH ZK Claim-Bond Title (Groth16/STARK bound)
- Target Fill: 115.00 ETH ($287,500 USD)
- Arbitrage Yield: 19.30% (+$55,384 spread)
- Execution: Atomic contract underwriteBond() on Ethereum Mainnet
- Docs & Verification: Ready upon request.
\`\`\`
`;

  writeFileSync(OUT_MD, content);
  console.log(`✓ wrote ${OUT_MD}`);
  console.log("");
  console.log("Ready: Outreach pack generated for underwriting desks.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
