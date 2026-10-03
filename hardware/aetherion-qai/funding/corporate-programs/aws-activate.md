# AWS Activate — Application Research + Draft
**Date researched:** 2026-09-26
**Application URL:** https://aws.amazon.com/startups/lp/aws-activate-credits

## Eligibility Verdict (one of: ELIGIBLE / CONDITIONALLY ELIGIBLE / NOT ELIGIBLE, with 2-3 sentence rationale; name the specific tier if eligible)

**CONDITIONALLY ELIGIBLE — Activate Founders tier only.** Aetherion QAI fits the Founders profile: pre-revenue, pre-product (pre-silicon), solo founder, and not associated with any accelerator or VC — which is exactly the self-funded/bootstrapped profile the Founders package is designed for. It is **NOT ELIGIBLE** for the Portfolio tier because that requires affiliation with an AWS Activate Provider (accelerator/VC/incubator) plus an Organizational ID, which Lux does not have.

## Eligibility Requirements Found (bulleted, with source note; include tier structure)

Two packages, per the official AWS Activate page (verified 2026-09-26):

**Activate Founders — $1,000 USD in AWS credits**
- Startup founded in the past 10 years
- NOT yet associated with an Activate Provider
- New to AWS Activate credits (no prior Activate credits)
- Self-funded OR pre-Series B (most recent funding round within the last 12 months, if applicable)
- Fully functioning company website
- Source: official AWS page, https://aws.amazon.com/startups/lp/aws-activate-credits

**Activate Portfolio — up to $100,000 USD in AWS credits**
- Startup founded in the past 10 years
- MUST be associated with an Activate Provider and have their Organizational ID (thousands of accelerators, VCs, and startup orgs worldwide; e.g., Y Combinator, Techstars, Sequoia, a16z)
- Must NOT have previously received AWS Activate credits of equal or greater value
- Self-funded OR pre-Series B (most recent funding round within the last 12 months, if applicable)
- Fully functioning company website
- Source: official AWS page, https://aws.amazon.com/startups/lp/aws-activate-credits

**Application process (per official page):**
1. Create a personal AWS Builder ID using a professional email address
2. Choose the Activate package (Founders or Portfolio)
3. Provide startup details (product info, funding details — AWS warns inaccurate info can get the application denied)
4. Link an AWS account to the Builder ID and submit; decision within 7–10 business days

**Useful nuances from third-party guides (secondary sources, 2025–2026):**
- Founders can upgrade to Portfolio later; receiving Founders does not block a later Portfolio application, because Portfolio only excludes applicants who already received credits of *equal or greater value* ($1,000 < up to $100,000). You cannot hold both simultaneously. (cloudvisor.co guide, updated Sep 2026)
- Portfolio applications also typically ask for applicant LinkedIn and Org ID entered at apply time. (bluematador.com)
- Portfolio credit amount varies by provider — some providers' Org IDs grant smaller amounts ($5k–$25k); the $100,000 cap is not automatic. (cloudvisor.co)

## Blockers (bulleted list; empty if none. Be blunt.)

- **Activate Portfolio: HARD BLOCKER — no Activate Provider affiliation.** Lux has no accelerator, incubator, or VC relationship and therefore no Organizational ID. Portfolio is off the table until that changes. This is not fixable with paperwork; it requires joining a provider program or raising from a provider VC.
- **[NEEDS LUX] Functioning website verification.** Eligibility requires a "fully functioning company website." aetherion-oracle.com exists but has known live issues (e.g., a broken contact page; GitHub reconnection for fixes is still pending). AWS will check the site — the URL must resolve to a working site at apply time.
- **[NEEDS LUX] Professional email on the company domain.** The application starts with an AWS Builder ID created from a professional email address. No business email on aetherion-oracle.com is known to exist yet.
- **[NEEDS LUX] AWS account.** Lux needs an AWS account (or Builder ID linked to one) to apply. Unknown whether one exists.
- **Entity status: soft unknown.** Official eligibility text does not explicitly require incorporation, but the application form will ask company/legal-entity questions. Do NOT claim any entity status on the application; answer exactly what is true.

## Draft Application Answers (Q&A; use [NEEDS LUX] flags wherever the fact isn't in the company facts)

- **Q: Company name** → Aetherion QAI
- **Q: Company website** → aetherion-oracle.com
- **Q: What does your company do / describe your product?** → Aetherion QAI is developing a novel AI accelerator chip architecture with hardware-level verifiable inference — cryptographic proof of computation at the silicon level.
- **Q: Sector / industry?** → AI hardware / semiconductors / deep tech
- **Q: What stage is your company at?** → Pre-silicon, design stage. ISA is defined; early RTL modules are at placeholder stage. Targeting a 130nm MPW shuttle via a foundry program. No prototype, no measured performance, no revenue, no customers.
- **Q: Who is on the founding team?** → Solo founder: Travis D Jones, based in Blanco, TX (Hill Country, Texas). Born in Texas, raised on a family ranch in the Hill Country.
- **Q: Where is the company located?** → Blanco, Texas, USA
- **Q: Funding status / have you raised outside funding?** → [NEEDS LUX] — confirm: no external funding raised, fully self-funded? (Company facts indicate a solo founder with no revenue or customers, but funding history was not stated. AWS accepts "self-funded" — but say only what Lux confirms.)
- **Q: When was the company founded?** → [NEEDS LUX] — founding date/year. (Must be within the past 10 years to qualify.)
- **Q: Legal entity type / incorporation status?** → [NEEDS LUX] — do NOT guess. Leave blank or state "not yet incorporated" if that is the truth.
- **Q: How many employees?** → [NEEDS LUX] — do not invent. (Known only that it is a solo founder; contractors or cofounders unknown.)
- **Q: How do you plan to use AWS?** → [NEEDS LUX] — plausible uses for a pre-silicon chip startup include EDA/simulation compute (EC2), storage for design artifacts (S3), and hosting the company website — but this must reflect Lux's actual intended usage, not speculation.
- **Q: Applicant LinkedIn profile** → [NEEDS LUX] — AWS applications typically require the applicant's LinkedIn showing affiliation with the startup.
- **Q: Are you associated with an accelerator, incubator, or VC?** → No. (Fits the Founders tier; this answer is what keeps Portfolio out of reach.)
- **Q: Have you received AWS Activate credits before?** → [NEEDS LUX to confirm, but assumed No based on facts provided.]
- **Q: Professional email / AWS Builder ID** → [NEEDS LUX] — needs a business email on the aetherion-oracle.com domain (or confirmation the domain has mail set up).

## Expected Benefit Tier (honest assessment for a pre-silicon solo-founder chip startup — name the realistic tier and credit amount)

**Activate Founders — $1,000 USD in AWS credits.** That is the realistic ceiling today. It is real money for a pre-silicon one-person shop: enough to cover website hosting, early EDA tool runs or simulation compute on EC2, and S3 storage for design artifacts for many months. It will not move the needle on a full tape-out budget, and it should not be framed as such. The Portfolio tier (up to $100,000) is not realistic until Lux has an Activate Provider relationship — and note that $100,000 is a cap tied to the provider's Org ID, not a guaranteed amount. Realistic path: take Founders now, upgrade to Portfolio later if/when an accelerator or VC affiliation materializes.

## Recommended Sequencing (should this be applied to before/after the other three programs — NVIDIA Inception, Google for Startups Cloud, Microsoft Founders Hub, AWS Activate — and why? One paragraph.)

Apply to **AWS Activate (Founders) and Microsoft Founders Hub in parallel, first** — both have self-serve no-VC-required entry tiers (Founders Hub famously has a no-funding $1,000 Azure tier), and getting AWS Founders credits does not disqualify Aetherion from any larger tier later, so there is no cost to going early. **NVIDIA Inception next** — its application is free and doesn't require accelerator affiliation, though as a pre-silicon hardware startup the benefit is mostly ecosystem/GTM rather than GPU credits, so it's low-urgency. **Google for Startups Cloud last among the self-serve options** — its meaningful credit tiers (up to $200,000, and higher for AI-first startups) generally require partner/VC routing that Aetherion doesn't have yet, making it the one most likely to stall; apply anyway for whatever self-serve tier is available, but treat the large Portfolio-style tiers across all four programs as a second wave, contingent on Lux joining an accelerator or taking provider-aligned funding. One timing note: AWS Founders credits expire (typically 12 months), so Lux should apply when ready to actually burn compute — but with the website and email prerequisites unresolved, he isn't losing anything by preparing the application now.
