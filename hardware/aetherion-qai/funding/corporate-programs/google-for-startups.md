# Google for Startups Cloud Program — Application Research + Draft
**Date researched:** 2026-09-26
**Application URL:** https://startup.google.com/cloud/
**Official eligibility/benefits page:** https://cloud.google.com/startup/benefits

## Eligibility Verdict
**CONDITIONALLY ELIGIBLE — Start tier only.** Aetherion QAI matches the Start tier profile (pre-funding technology startup), which has no institutional-funding requirement — the only tier realistically available, worth up to $2,000 USD in credits valid for one year. The verdict is conditional because (a) the founding date is unknown, and the current Start-tier rule requires founding within the last 24 months; (b) the Start tier is written for companies with a "working MVP" and a "well-defined product roadmap," and a pre-silicon chip startup with placeholder RTL is a thin fit for the MVP bar; and (c) acceptance is at Google Cloud's sole discretion (footnote 4 on the official page).

## Eligibility Requirements Found
Tier structure per the official Google Cloud benefits page (fetched 2026-09-26; note some details have tightened vs. older guides):

**Start tier** — "for digital-native startups with a working MVP, a clear business model, and plans to seek venture funding soon." Requirements:
- Technology startup planning to seek venture funding soon
- Founded within the **last 24 months**
- Not yet received Google Cloud credits (beyond the free trial)
- Demonstrate a well-defined product roadmap and a clear vision for market disruption
- Benefits: up to **$2,000 USD** in Google Cloud credits, valid **one year**; $200 Google Skills credits; Google Workspace Business Plus free 12 months (new signups); startup community access
- Basic application prerequisites (startup.google.com/cloud): GCP account with billing ID, publicly available company website, company email domain matching the website domain, founded within 5 years (10 for Scale) — note the "5 years" on the application page conflicts with the "24 months" on the benefits page; the benefits page is the governing terms for approval

**Scale tier** — "for VC-funded startups ready to grow and scale." Requirements:
- Raised pre-seed/seed equity rounds within the last 5 years, or Series A within the last 12 months — from an **institutional investor or VC** (SAFE agreements eligible; Web3 token raises and foundation grants also accepted for that track)
- Founded within the last **5 years**; stealth supported upon verification of funding
- Not yet received more than $5,000 in Google Cloud credits
- Benefits: up to **$200,000 USD** in credits (Year 1: 100% up to $100K; Year 2: 20% up to an additional $100K); $500 Skills credits; Enhanced Support credits up to $12K for one year; Startup Success Manager; Maps credits

**AI-first uplift (inside Scale tier):** for AI-first startups — Year 1 coverage goes up to **$250K** instead of $100K, making the two-year maximum **up to $350,000 USD**, plus dedicated AI training, webinars, and experts.

Explicit exclusions (footnote 4): acceptance is at Google's discretion; ineligible categories include companies that have IPO'd or been acquired, educational institutions, government entities, nonprofits, personal blogs, dev shops/consultancies/agencies, **cryptocurrency mining companies**, and companies distributing tokens contrary to regulatory guidance. Funding via angel, friends & family, crowdfunding, prize money, or government grants does **not** qualify a startup for Scale (but is evaluated for other tiers).

Source notes: tier/credit figures and all requirement language above come from https://cloud.google.com/startup/benefits as fetched on 2026-09-26. The $350K AI-track summary was cross-checked against a June 2026 founder guide (creditforstartups.com, last crawled ~3 hours before research) and a July 2026 program comparison (qovery.com) — all agree on the structure. The application URL https://startup.google.com/cloud/ was verified live on 2026-09-26.

## Blockers
- **$350K AI-first tier: hard BLOCKER.** Requires verified equity funding (seed–Series A) from an institutional investor or VC plus AI at the core of the product. Aetherion has raised no institutional funding. This tier is unreachable until a priced/institutional round closes. Do not promise it.
- **Scale tier ($200K): hard BLOCKER.** Same funding requirement (pre-seed/seed within last 5 years or Series A within last 12 months, from an institutional investor). Aetherion is pre-funding. Unreachable today.
- **Start tier conditional on founding date: [NEEDS LUX].** Rule is "founded within the last 24 months." Entity status and any founding date are unknown for Aetherion. If the company was founded more than 24 months ago, even the Start tier fails — confirm before applying.
- **"Working MVP" criterion is a soft blocker.** The Start tier is explicitly for startups with a working MVP and clear business model. A pre-silicon design-stage chip company (ISA defined, early placeholder RTL, no prototype) can argue a "digital prototype" position, but Google may reject on this ground. Not disqualifying on paper; expect scrutiny.
- **Infrastructure prerequisites:** a GCP account with a billing ID and a company-domain email matching aetherion-oracle.com must exist before applying. Do not claim either exists.
- Note on exclusions: footnote 4 excludes cryptocurrency mining companies and token-distributing companies. Aetherion QAI as described here is an AI-accelerator chip company; the application should describe it strictly as such and avoid framing around token activity.

## Draft Application Answers

> Only questions answerable truthfully from the company facts are drafted. Everything else is flagged **[NEEDS LUX]** with exactly what is needed.

**Q: Company name**
A: Aetherion QAI

**Q: Company website**
A: https://aetherion-oracle.com

**Q: What does your company do? (short description)**
A: Aetherion QAI is developing a novel AI accelerator chip architecture with hardware-level verifiable inference — cryptographic proof of computation enforced at the silicon level. [NEEDS LUX: one-sentence plain-language value proposition — who is the customer and what painful problem does verifiable inference solve for them? Google wants a "clear business model," which we cannot truthfully claim today.]

**Q: Founder(s)**
A: Travis D Jones — solo founder, based in Blanco, Texas (Hill Country, Texas). Born in Texas; raised on a family ranch in Hill Country. [NEEDS LUX: nothing further — do not add education, employment history, or credentials, per facts. If the form requires a title, "Founder" is the only title supported by the facts.]

**Q: Team size**
A: 1 (solo founder).

**Q: When was the company founded?**
[NEEDS LUX]: the application requires a founding date, and the Start tier demands founding within the last 24 months. No founding date or entity status exists in the company facts. Provide the date the company (or project) was started — and confirm it is within the last 24 months.

**Q: Legal entity / incorporation status**
[NEEDS LUX]: the application may ask for entity type and country of incorporation. Per the facts, entity status is UNKNOWN — do not enter LLC, C-corp, EIN, or any status. Decide first whether to form an entity; do not fabricate one on the form.

**Q: Headquarters location**
A (partial): Founder is based in Blanco, Texas, USA. [NEEDS LUX]: confirm the company's official HQ city/state/country (likely Blanco, TX, USA, but confirm — especially if an entity will be formed in a different jurisdiction).

**Q: Funding stage / total funding raised**
[NEEDS LUX]: confirm the accurate statement — expected to be "$0 raised; pre-seed, bootstrapped, no institutional investors." Do not select a pre-seed/seed round or enter any amount unless it is real. Aetherion targets the Start tier precisely because it is pre-funding; claiming any institutional funding would push the application into the Scale tier, where funding is verified and the false claim would fail.

**Q: How do you plan to use Google Cloud?**
A (draft — a plan, not a claim of existing use): "As a pre-silicon deep-tech hardware startup, we plan to use Google Cloud for compute-intensive RTL design and verification: Compute Engine VMs for simulation and synthesis toolchains, Cloud Storage for design artifacts and tapeout data, and CI/CD for our RTL flow — plus hosting for our engineering and company infrastructure. The Start-tier credits would fund our design-iteration compute as we progress toward a 130nm MPW shuttle." [NEEDS LUX: confirm this is actually the intended use of GCP (vs. another cloud already in use for EDA tooling).]

**Q: Contact email**
[NEEDS LUX]: a company-domain email matching aetherion-oracle.com (e.g., founder@aetherion-oracle.com) must exist and be verifiable — Google's prerequisites require the email domain to match the company website. Provide the address once created; the application cannot be submitted without it.

**Q: GCP billing account**
[NEEDS LUX]: a GCP account with an active billing ID is a prerequisite. Create it before applying (no credits needed to create it), and have the billing account ID on hand for the form.

**Q: Have you received Google Cloud credits before?**
A (per facts): No — not beyond any free trial. [NEEDS LUX: confirm no prior Google Cloud credits were ever received under any account associated with the founder or company.]

**Q: Product roadmap / market vision**
[NEEDS LUX]: the Start tier requires "a well-defined product roadmap and a clear vision for market disruption." Facts support: ISA defined; early RTL modules; targeting 130nm MPW shuttle via foundry program. Needed from Lux: 3–5 milestone roadmap with rough timeframes (RTL completion → verification → MPW shuttle → bring-up → sampling), and the target customer/market statement. Do not invent dates or foundry names.

## Expected Benefit Tier
**Start tier: up to $2,000 USD in Google Cloud credits, valid one year**, plus $200 in Google Skills credits and 12 months of Google Workspace Business Plus for new signups. That is the realistic and honest ceiling for Aetherion today — it is the only tier with no institutional-funding requirement. The **$350,000 AI-first figure is explicitly out of reach**: it sits inside the Scale tier and requires verified VC equity funding (seed–Series A) on top of being AI-first. The Scale tier's standard $200K is likewise gated behind the same funding requirement. Aetherion becomes eligible for Scale/AI-first only after closing an institutional round — at which point the application should be re-filed (or the Start-tier grant can be a stepping stone: one Africa-program variant of these terms even notes Start recipients may later apply for larger credits once the entry grant is exhausted, though that is not in the main-program terms).

## Recommended Sequencing
Apply to Google for Startups **early but not first** — specifically after creating the GCP billing account and the aetherion-oracle.com email, and after confirming the founding date falls within the 24-month Start-tier window. As verified today, Google's published terms do not penalize holding other providers' credits, so there is no conflict in applying to multiple programs; and Google's $2,000 Start tier is self-serve with no funding requirement, making it one of the lowest-friction options on the table. A sensible order: (1) Microsoft for Startups Founders Hub first — it grants $1,000 immediately with no application and up to $5,000 on business verification (per a July 2026 comparison verified today), the fastest money; (2) Google for Startups Start tier second, since the $2,000 credits fund real EDA/design compute and the application is short (~15 minutes) once the billing ID and domain email exist; (3) AWS Activate self-serve ($5K tier) in parallel, since its larger tiers require an accelerator/VC provider org ID Aetherion does not yet have; (4) NVIDIA Inception last, because its eligibility (per a September 2026 GPU-credits guide verified today) requires official incorporation plus a working website — and incorporation is currently unknown for Aetherion, making Inception the natural trigger to resolve entity formation. Revisit Google Scale/AI-first ($200K–$350K) only after an institutional round closes.
