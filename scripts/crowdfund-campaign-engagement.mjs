#!/usr/bin/env node
/**
 * scripts/crowdfund-campaign-engagement.mjs
 * Generates automated crowdfunding campaign assets, backer dispatches, 
 * press announcements, and investor syndicate pitches for Aetherion QAI.
 */

import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT_DIR = join(ROOT, "public/treasure");
const FUNDING_DIR = join(ROOT, "hardware/aetherion-qai/funding");

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
if (!existsSync(FUNDING_DIR)) mkdirSync(FUNDING_DIR, { recursive: true });

const CAMPAIGN = {
  title: "Aetherion QAI: Building the Chip That Proves What AI Computed",
  tagline: "AI runs on trust. We're building the chip that replaces trust with proof.",
  goal: "$100,000",
  stretchGoal1: "$150,000 (Dual FPGA Platform Validation)",
  stretchGoal2: "$250,000 (ASIC MPW Shuttle Tapeout Deposit)",
  campaignUrl: "https://www.excaliburcrypto.com/crowdfund",
  handheldUrl: "https://www.excaliburcrypto.com/handheld",
  pitchDeckUrl: "https://www.excaliburcrypto.com/chipset/pitch-deck.html",
  founder: "Travis D Jones",
  contactEmail: "sphinxqasi@gmail.com",
  viralTags: ["#ShowMeTheReceipt", "#AetherionQAI", "#VerifiedCognition", "#SovereignHandheld"],
};

const SOCIAL_THREADS = [
  {
    platform: "Twitter / X",
    thread: [
      "1/7 An AI denies your loan. An AI flags your resume. An AI recommends surgery.\n\nWhen you ask *which model made the call and what did it see?* There is no answer. Just a black box.\n\nEvery chip on earth is built for speed. None is built for proof.\n\nUntil now. 🧵👇",
      "2/7 Today we are launching the crowdfunding campaign for Aetherion QAI: Building the Chip That Proves What AI Computed.\n\nWe're putting CAD.SEAL, CAD.COMMIT, and CAD.VERIFY directly into silicon.\n\nLive campaign: https://www.excaliburcrypto.com/crowdfund",
      "3/7 This isn't software bolted on after the fact. It's the HTTPS moment for AI.\n\nWhen Intel put AES-NI into silicon, encryption became free. We are making cryptographic verification a native hardware primitive for every token generated.",
      "4/7 And for corporate boards, M&A dealmakers, and defense envoys who are banned from pasting confidential terms into cloud LLMs: meet the Aetherion APO-01 Sovereign Handheld.\n\nCNC Titanium unibody. Physical mechanical mic/RF cutoffs. 32 TOPS localized NPU. 100% offline.",
      "5/7 Test drive the interactive handheld simulator directly in your browser:\nhttps://www.excaliburcrypto.com/handheld\n\nToggle the physical kill switches, sample real-time quantum entropy, and generate turn-by-turn Merkle audit receipts.",
      "6/7 Radical transparency: We will publish every synthesis log, timing report, and benchmark publicly—pass or fail.\n\nTiers start at $1. Sandbox beta at $49. APO-01 Priority allocations at $2,499.",
      "7/7 Ask any AI today: 'Prove what you just computed.'\n\nPost what happens. Tag it #ShowMeTheReceipt.\n\nBack the verified computing era: https://www.excaliburcrypto.com/crowdfund",
    ],
  },
  {
    platform: "LinkedIn / Executive Newsletter",
    content: `Why the Era of Blind AI Trust Ends in Silicon.

In 2026, enterprise legal teams, private equity dealmakers, and corporate boards face an existential dilemma:
Cloud LLMs provide immense cognitive leverage, but pasting 1,000-page M&A data rooms or board minutes into cloud servers creates unacceptable subpoena risk and confidentiality leaks.

At Aetherion QAI, we are solving this at both the silicon and hardware layers:
1. The 22-Opcode Aetherion ISA: Hardware-native cryptographic receipts (CAD.SEAL) for verifiable inference.
2. The Aetherion APO-01 Sovereign Handheld: An air-gapped, Grade 5 Titanium deliberation appliance with mechanical power kill-switches and a 32 TOPS localized NPU.

We are inviting our community, research partners, and enterprise patrons to back our prototype development campaign:
https://www.excaliburcrypto.com/crowdfund

Join us as we replace trust with proof.`,
  },
  {
    platform: "Hacker News / Show HN Draft",
    title: "Show HN: Aetherion QAI – An instruction set architecture for verifiable AI inference",
    body: `Hey HN,

I've been designing an AI accelerator architecture built around a simple principle: if AI is going to make high-stakes decisions, it must prove what it computed.

Current AI inference relies on blind trust. Confidential VMs isolate the host, but they don't produce cryptographic proof of model execution.

The Aetherion ISA defines 22 opcodes with first-class seal/commit/verify primitives. We've built an interactive simulator, an emulated quantum assembly VM, and an air-gapped hardware design (APO-01).

You can run the interactive simulator in browser:
https://www.excaliburcrypto.com/handheld

Campaign & open spec roadmap:
https://www.excaliburcrypto.com/crowdfund

Happy to answer technical questions about opcode semantics, non-Hermitian skin memory, and the FPGA synthesis targets!`,
  },
];

// Write structured JSON to public treasure
const outPayload = {
  campaign: CAMPAIGN,
  generatedAt: new Date().toISOString(),
  socialThreads: SOCIAL_THREADS,
  status: "ENGAGEMENT_READY",
};

writeFileSync(join(OUT_DIR, "crowdfund-engagement-pack.json"), JSON.stringify(outPayload, null, 2));

// Write markdown summary
const mdSummary = `# Aetherion QAI Crowdfunding Campaign Dispatch & Engagement Guide

**Campaign Title:** ${CAMPAIGN.title}  
**Target Goal:** ${CAMPAIGN.goal} | **Stretch:** ${CAMPAIGN.stretchGoal1}  
**Live URL:** [${CAMPAIGN.campaignUrl}](${CAMPAIGN.campaignUrl})  
**Handheld Simulator:** [${CAMPAIGN.handheldUrl}](${CAMPAIGN.handheldUrl})  

---

## 1. Social Launch Thread (Twitter / X)
${SOCIAL_THREADS[0].thread.join("\n\n")}

---

## 2. Executive / LinkedIn Announcement
${SOCIAL_THREADS[1].content}

---

## 3. Hacker News Launch
**Title:** ${SOCIAL_THREADS[2].title}  
\`\`\`
${SOCIAL_THREADS[2].body}
\`\`\`
`;

writeFileSync(join(FUNDING_DIR, "CAMPAIGN_DISPATCH.md"), mdSummary);

console.log("✓ Crowdfunding campaign engagement pack successfully generated!");
console.log("  → public/treasure/crowdfund-engagement-pack.json");
console.log("  → hardware/aetherion-qai/funding/CAMPAIGN_DISPATCH.md");
