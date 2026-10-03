# Microsoft for Startups Founders Hub — Application Research + Draft
**Date researched:** 2026-09-26
**Application URL:** https://www.microsoft.com/en-us/startups/apply (apply via **Get started**; program home: startups.microsoft.com)

## Eligibility Verdict
**NOT ELIGIBLE** — The current Microsoft for Startups eligibility criteria (verified today on the official Microsoft Learn page, learn.microsoft.com/en-us/microsoft-for-startups/overview) require that the startup "develop a software-based product or service that is owned by your company." Aetherion QAI's product is an AI accelerator *chip* — a hardware architecture (ISA defined, early RTL, targeting a 130nm MPW shuttle), pre-silicon. Hardware is not a software-based product, so the core criterion is not met. The incorporation status is also unknown, and the "privately held and for-profit" criterion presumes a company exists. If a software product or software-delivered service is ever added to the offering, the verdict would change.

## Eligibility Requirements Found (bulleted, with source note)
From the official Microsoft Learn overview page ("What is Microsoft for Startups?", crawled ~2 months before this research):
- Develop a **software-based product or service** that is owned by your company (official, hard criterion)
- Be privately held and for-profit
- Be headquartered in a country where Azure services are available (Texas, USA qualifies)
- Not have received more than $350,000 in lifetime free Azure credits
- Not have raised Series C funding or later (no Series C cap concern; funding status unknown)
- Not be an educational institution, government organization, consultancy, or agency
- Not be involved in cryptocurrency mining

Corroborating details from third-party guides dated 2025–2026 (startupgatha.com, pitchbob.io, Medium Jan 2026, xraise.ai):
- Tiers: **Ideate** (~$1,000 credits; requires LinkedIn-profile verification) → **Develop** (~$5,000; requires business verification) → **Grow** (~$25,000) → **Scale** (up to **$150,000**); higher tiers may be unlocked earlier with an Investor Network referral code
- Beyond credits: free M365, GitHub Enterprise seats, Visual Studio subscriptions, $2,500 OpenAI credits, unlimited 1:1 technical advisory sessions
- No equity, no funding requirement, no referral needed for the basic path; applications reviewed within ~3 business days

## Blockers
- **BLOCKER 1 — Product is hardware, not software.** Official criterion: "Develop a software-based product or service that is owned by your company." Aetherion QAI is a pre-silicon AI accelerator chip architecture (ISA defined, early RTL modules, targeting a 130nm MPW shuttle). The product is silicon, not software. This fails the core eligibility test as the company is currently described. No workaround is honest here.
- **BLOCKER 2 — Entity status unknown.** The criteria assume a company that is "privately held and for-profit." No incorporation, EIN, LLC, or C-corp status is established — this fact set says entity status is UNKNOWN, so I cannot claim it. (Third-party guides say idea-stage founders without legal registration can *apply* at the Ideate tier, but the official criteria still describe a privately held for-profit company; and even then Blocker 1 stands.)
- **BLOCKER 3 — Solo founder, no MVP/prototype.** Not a formal blocker (the program accepts idea-stage founders), but a solo founder with no prototype would tier at Ideate (~$1,000), and unlocking Develop-tier (~$5,000) requires business verification that cannot be completed without a registered business.

## Draft Application Answers (Q&A; use [NEEDS LUX] flags wherever the fact isn't in the company facts)
*Typical Founders Hub application questions (based on third-party application walkthroughs, Medium Jan 2026 and startupgatha.com guides — these reflect the questions applicants report seeing; exact wording on the live form may vary):*

**Q: Company name**
A: Aetherion QAI.

**Q: Company website**
A: aetherion-oracle.com

**Q: What does your company do / product description?**
A: Aetherion QAI is developing a novel AI accelerator chip architecture featuring hardware-level verifiable inference — cryptographic proof of computation performed at the silicon level. The company is at the design stage (pre-silicon): the ISA is defined, early RTL modules are in development, and the target is a 130nm MPW (multi-project wafer) shuttle via a foundry program. There is currently no prototype, no measured performance data, no revenue, and no customers.

**Q: Industry / sector**
A: AI hardware / semiconductors / deep tech.

**Q: Product stage**
A: Pre-silicon design stage — concept/design; no MVP, no prototype, no measured performance.

**Q: Founder name / role**
A: Travis D Jones, founder (currently solo founder), based in Blanco, Texas (Hill Country).

**Q: Founder bio / background**
A: Born in Texas; raised on a family ranch in the Hill Country of Texas.
[NEEDS LUX] — The application may ask for education and employment history. Nothing about education, prior employers, or technical credentials is in the verified facts, and I will not invent any. Lux must supply or decline.

**Q: Is the company incorporated? Company type (LLC/C-corp), EIN, date founded**
A: [NEEDS LUX] — Entity/incorporation status is UNKNOWN. I cannot and will not claim incorporation, LLC/C-corp status, an EIN, or a founding date. If Aetherion QAI is not yet a legal entity, this must be left blank or answered "not yet formed." This is also the Blocker 2 point above.

**Q: Team size / employee count**
A: One (solo founder).
*(No other headcount is in the facts; do not add contractors/advisors unless Lux confirms.)*

**Q: LinkedIn profile (for Ideate-tier identity verification)**
A: [NEEDS LUX] — Lux's LinkedIn profile URL. Needed for the Ideate tier's LinkedIn verification step.

**Q: Funding raised / investors**
A: [NEEDS LUX] — Not in the verified facts. Answer truthfully (none/self-funded vs. any actual raise). Do not invent funding.

**Q: Revenue / customers / traction**
A: None — no revenue, no customers, pre-silicon. State this plainly.

**Q: How will you use Azure?**
A: [NEEDS LUX] — Honestly, at the pre-silicon stage the cloud need is EDA/simulation compute (RTL simulation, verification, synthesis), documentation/build tooling, and web presence — not the software workloads Microsoft's program is built around. If Lux wants this draft completed, he must confirm what Azure services he actually intends to use. (Note: this also underscores Blocker 1 — the program funds building and running *software* on Azure.)

**Q: Demo video / screenshots / prototype link**
A: [NEEDS LUX] — None exist (no prototype). Do not fabricate.

**Q: Investor/accelerator referral code**
A: [NEEDS LUX] — None in the facts. Without a code, only the basic self-serve path is available.

## Expected Benefit Tier (honest assessment for a pre-silicon solo-founder chip startup)
**$0 — not eligible** under the current software-based-product requirement. For reference only: *if* the software criterion were met, a solo founder with no prototype and an unverified business would land at the **Ideate tier (~$1,000 in Azure credits)** via LinkedIn verification, with Develop-tier (~$5,000) gated behind business verification that requires a registered entity. But because the core product is hardware, tier assignment is moot.

## Recommended Sequencing (should this be applied to before/after the other three programs — NVIDIA Inception, Google for Startups Cloud, Microsoft Founders Hub, AWS Activate — and why? One paragraph.)
Microsoft for Startups Founders Hub should be applied to **LAST** of the four, and only after re-evaluating eligibility. NVIDIA Inception is the natural first application — it is free, has no hard funding or incorporation prerequisites, and is the most hardware/AI-silicon-friendly of the four (it explicitly supports deep-tech and AI hardware companies, offering training, partner GPU-cloud credits, and VC introductions, which map to Aetherion's actual pre-silicon EDA/simulation needs). AWS Activate's self-serve Founders tier ($1,000) comes second: it accepts idea-stage, unincorporated, unfunded founders and provides real compute for RTL simulation/tooling, with the larger Portfolio tier gated behind an accelerator/VC partner. Google for Startups Cloud comes third — its meaningful tiers ($200k–$350k Scale) generally require funding or a partner referral, which Aetherion does not yet have, so it is better timed after incorporation and any seed round. Microsoft for Startups Founders Hub goes last because, as researched today, its official eligibility requires a software-based product — a hard blocker for a pre-silicon chip company — so applying now would waste a review cycle; it only becomes viable if the offering gains a software product or service layer, at which point even a $1,000 Ideate-tier entry would be honest.
