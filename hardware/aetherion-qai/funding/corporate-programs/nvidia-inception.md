# NVIDIA Inception — Application Research + Draft
**Date researched:** 2026-09-26
**Application URL:** https://www.nvidia.com/en-us/startups/

## Eligibility Verdict
**NOT ELIGIBLE.** NVIDIA Inception has one non-negotiable gate: the company must be **officially incorporated**, with the application requesting the incorporation date and EIN — and companies that have not been formally registered cannot apply (sources: nvidia.com page + multiple Sept 2026 guides). Aetherion QAI's entity status is unknown and nothing may be claimed about incorporation, LLC, C-corp, or EIN, so the application cannot be completed truthfully today. The other three core requirements (under 10 years old, at least one developer, working website) are met or presumptively met, and neither revenue nor funding is required — so once an entity is formally registered, eligibility flips to eligible.

## Eligibility Requirements Found
- **Officially incorporated** — hard requirement; application asks for incorporation date and EIN; unincorporated companies cannot apply. (per opportunitiesfeed.com 2026-09-14 guide; thundercompute.com guide; devcuration.com 2026-09-14)
- **Less than 10 years old.** (same sources)
- **Employ at least one developer.** (same sources; a founder-engineer counts)
- **Maintain a functioning/working company website.** (same sources; a basic landing page suffices per the github.com pre-req checklist crawled Aug 2026)
- **NOT required:** revenue, funding, or current use of NVIDIA GPUs/SDKs. Funding status is requested on the form only to identify candidates for VC introductions. (per opportunitiesfeed.com; official nvidia.com page: "apply regardless of your company's current funding stage")
- **Explicitly excluded organizations:** consulting and outsourced-development firms; companies associated with cryptocurrency (exclusion added ~April 2025); cloud service providers; resellers and distributors; publicly listed companies. (per thundercompute.com, June 2026; devcuration.com, Sept 2026)
- **No fees, no equity, no deadlines, no cohorts** — applications accepted year-round; typical initial response in 2–4 weeks from a partner manager. (per thundercompute.com; github.com checklist)
- **Caution:** at least one Sept 2026 report (forums.developer.nvidia.com, July 2026) shows applications can be auto-declined by an automated screen; appeals go to Inceptionprogram@nvidia.com. Keep the company description clearly AI/hardware and free of crypto keywords.

## Blockers
- **No confirmed legal entity — BLOCKER.** "Officially incorporated" is a hard eligibility requirement and the application asks for incorporation date and EIN. Entity status is unknown and may not be invented. No application can be submitted until a legal entity (e.g., LLC or C-corp) is formally registered and the certificate/EIN exist.
- **Crypto-association risk — soft blocker worth managing.** NVIDIA has excluded crypto-associated companies since April 2025, and automated screening appears keyword-sensitive. The founder publicly claims authorship of a crypto-related BitcoinTalk post (BIP-369 CADUCEUS draft) and has built the ATEX/SKYNT bridge projects. Aetherion QAI is an AI hardware company, not a crypto company, but keep the application, website, and pitch deck strictly AI-silicon focused and avoid crypto terminology or links to crypto projects.
- **No pitch deck exists.** The application requires uploading a company pitch deck (8–12 slides covering mission, solution, product status, team, GPU/workload use case, and the ask; per github.com pre-req checklist, Aug 2026). One must be created truthfully at the design stage — no prototype, no measured performance, no traction claims.
- **Business email on the company domain.** Application forms and appeals expect a domain email (e.g., @aetherion-oracle.com). [NEEDS LUX] — confirm such an address exists or create one; free mail addresses risk automated rejection.
- **"Working website" unverified from the outside.** The company site aetherion-oracle.com exists per company facts; [NEEDS LUX] — confirm it loads publicly and states what the company does (a bare placeholder risks failing the website check).

## Draft Application Answers

### Company information
- **Q: Company legal name** — [NEEDS LUX] Entity not yet formed. Must match the registered name exactly once incorporation is complete.
- **Q: Company website** — aetherion-oracle.com
- **Q: Incorporation date** — [NEEDS LUX] BLOCKED until the entity is formally registered. Certificate date required.
- **Q: EIN (Employer Identification Number)** — [NEEDS LUX] BLOCKED until the entity is registered.
- **Q: Industry / sector** — AI hardware / semiconductors (deep tech)
- **Q: Company location** — Blanco, Texas, USA
- **Q: Contact name and title** — Travis D Jones, Founder
- **Q: Business email** — [NEEDS LUX] Domain-based email (e.g., @aetherion-oracle.com) required; confirm or create.
- **Q: How many employees?** — [NEEDS LUX] 1 founder confirmed (solo founder per facts). Do not claim additional employees unless true.

### Company and product
- **Q: Describe your company and what it does.** — *Aetherion QAI is developing a novel AI accelerator chip architecture with hardware-level verifiable inference — cryptographic proof of computation at the silicon level.*
- **Q: What is the current stage of your product?** — *Pre-silicon, design stage. ISA is defined; early RTL modules are in development. No prototype, no measured performance, no revenue, no customers. Targeting a 130nm MPW shuttle via a foundry program.*
- **Q: What problem are you solving?** — [NEEDS LUX] Needs Lux's own one-to-two-sentence formulation. Draft-safe direction from facts: verifiable AI inference at the hardware level (cryptographic proof of computation), but Lux must approve the wording.
- **Q: Who are your customers?** — *None yet. Pre-revenue, pre-customer.* (Do not invent customers.)
- **Q: What is your funding status?** — [NEEDS LUX] Nothing may be claimed. If bootstrapped/self-funded, Lux must confirm before stating it.
- **Q: How do you use, or plan to use, NVIDIA technology?** — *No current use of NVIDIA GPUs or SDKs. During design verification, planned workloads include GPU-accelerated EDA simulation and RTL verification compute.* (Mark explicitly as planned, not current. Do not promise CUDA/NIM specifics that don't exist.)

### Pitch deck
- **Q: Upload a company pitch deck.** — [NEEDS LUX] No deck exists; one must be created. Per application guidance it should cover mission, solution, product status (honestly pre-silicon), team (solo founder), and the resource ask. No measured performance, funding, or traction claims may appear.

### Anything else
- **Q: Team background** — *Travis D Jones, founder, born in Texas and raised on a family ranch in the Hill Country.* Do not invent education or employment history; [NEEDS LUX] if any credentials are to be stated.
- **Q: Anything the reviewer should know about your technical approach?** — *Hardware-level verifiable inference: cryptographic proof of computation at the silicon level.* Do not disclose proprietary RTL detail in the application beyond what Lux approves; [NEEDS LUX] on disclosure comfort.

## Expected Benefit Tier
If accepted after incorporation: **standard member tier, not Premier.** Realistic benefits for a pre-silicon solo-founder chip startup: free NVIDIA Deep Learning Institute self-paced training credits, SDK/library access, preferred pricing on NVIDIA hardware/software, developer forum access, the monthly newsletter, and needs-based partner cloud credits via the Inception portal (NVIDIA allocates credit levels based on the stated workload — the third-party github checklist notes the pitch deck drives credit/support sizing, and a company with no GPU workload and no team scale should expect a modest baseline, not a headline allocation). Investor introductions via Inception Capital Connect and go-to-market/marketing support accrue to engaged, maturing members; Premier-level perks (dedicated relationship manager, co-marketing, showcase placement) are reserved for established traction — do not expect them. Note the indirect multiplier: Inception membership is a documented path into partner credits (e.g., AWS Activate up to $100k in cloud credits per thundercompute.com, Nebius up to $150k per github.com/gpu_hosting doc), which matters for future EDA/simulation compute spend.

## Recommended Sequencing
**Apply LAST of the four programs — after incorporation, not before.** The other three programs have no incorporation gate: Microsoft Founders Hub is self-service ($1,000 in Azure credits immediately, up to $5,000 with business verification, no funding required per the Sept 2026 GPU-hosting doc), and Google for Startups Cloud's Start tier requires no funding ($2,000). Get those first while entity formation is underway. NVIDIA Inception cannot be applied to at all until the entity exists — it asks for incorporation date and EIN on the form — and once accepted it acts as a **force multiplier**: Inception unlocks partner cloud-credit paths (AWS Activate, Nebius, DGX Cloud) that dwarf what the standalone applications offer, so applying to Inception after incorporation and then routing into AWS Activate through the partner channel maximizes total credits. Sequence: Microsoft Founders Hub → Google for Startups Cloud → incorporate → NVIDIA Inception → AWS Activate (via Inception partner benefits). Do not submit a premature, entity-less Inception application: an auto-decline from the screening bot burns the first impression.
