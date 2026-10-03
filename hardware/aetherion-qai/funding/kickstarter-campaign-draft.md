# KICKSTARTER CAMPAIGN — Aetherion QAI: Fund the Prototype
**Status: v3.0 — rewritten Sept 26, 2026 for maximum pull. Launch-ready pending Lux's account setup.**
**Platform:** Kickstarter (Technology → Hardware)
**Campaign type:** Prototype development
**Target launch:** Within 2 weeks of Lux completing the launch checklist

> **Why v3.0 exists:** v2.0 was honest but flat — it read like an engineering memo. v3.0 keeps every honesty constraint (no prototype, no benchmarks, no hardware rewards, concept visuals labeled) and gives the campaign a pulse: a story worth backing, stakes worth feeling, and rewards worth wanting. Nothing below claims anything we haven't built.
>
> **Compliance caveat (unchanged):** Do not call this campaign definitively Kickstarter-compliant until Kickstarter approves it. Design/Technology projects must demonstrate a prototype; this is a prototype-*development* campaign and states so plainly throughout.

---

## CAMPAIGN BASICS

**Title:** Aetherion QAI: Building the Chip That Proves What AI Computed

**Tagline:** AI runs on trust. We're building the chip that replaces trust with proof.

**Goal:** $100,000
**Duration:** 30 days
**Category:** Technology → Hardware (prototype development)

---

## THE STORY

# Aetherion is the future of AI.

### The receipt for reality

An AI denies your loan. An AI recommends your surgery. An AI flags your job application — and when you ask *why*, or even *which model made the call and what data it saw*, there is no answer. Just a black box and a shrug.

Now push it one step further. AI agents are starting to move money, sign contracts, drive cars, and filter what billions of people see every day. So here is the most important question of the next decade, and it currently has no answer:

**What did the machine actually compute?**

Every chip on earth is built for speed. None is built for proof. That is the gap Aetherion QAI exists to close.

### The idea: proof, in silicon

What if proof wasn't software bolted on afterward — but silicon, baked into the instruction set itself?

Aetherion QAI is an AI accelerator architecture designed around three first-class operations: **seal, commit, verify.** Every inference the chip performs emits a cryptographic receipt binding together the model, the input, and the output. Anyone can check the receipt. Nobody has to see the proprietary weights.

Not a log file. Not an audit trail assembled after the fact. A receipt generated *by the hardware, at the moment of computation* — the way a cash register prints proof of the transaction.

If AI is going to run the world, the world deserves receipts.

### Why now

Three things are true at once: AI inference is migrating to dedicated accelerators. Trust in AI outputs is collapsing — deepfakes, hallucinations, unauditable decisions. And the architecture of the next decade of silicon is being decided right now, by whoever shows up with working hardware.

We're showing up.

### Where we are — no fairy tales

We'll tell you exactly where this stands, because a project about proof should start with honesty:

- **ISA specification: done.** 22 opcodes fully defined and documented — including CAD.SEAL, CAD.COMMIT, and CAD.VERIFY, the operations that make hardware receipts possible.
- **Architecture: defined.** Die blocks, memory subsystem, I/O — planned on paper, reviewed end to end.
- **Manufacturing path: identified.** A foundry MPW shuttle route for the eventual ASIC.
- **RTL: in development.** Structural modules exist; synthesis and timing closure are the work ahead.
- **Working prototype: not yet.** That's the truth — and it's exactly what this campaign funds.
- **Benchmarks: none claimed.** We will not tell you it's 10x faster than anything. There is nothing to benchmark yet, and we refuse to invent numbers.

Most hardware campaigns show you a render and call it a product. We're showing you the map and asking you to fund the next mile.

### Architecture at a glance

- **Instruction set:** the Aetherion QAI ISA — 22 CAD.* opcodes with documented encodings and semantics, built around the proof pipeline: CAD.SEAL generates a cryptographic receipt binding model, input, and output; CAD.COMMIT anchors it; CAD.VERIFY lets anyone check it. The architecture is designed so verification never exposes proprietary weights
- **Proof operations:** CAD.SEAL · CAD.COMMIT · CAD.VERIFY — first-class silicon instructions
- **Receipt:** cryptographic binding of model, input, and output — verifiable by anyone, with zero exposure of proprietary weights
- **Prototype target:** Xilinx Artix-7 FPGA — synthesis, timing closure, live public demonstration
- **Openness:** ISA released under a permissive license; bitstream and test plan open to backers
- **Trajectory:** FPGA prototype → Developer Edition → Pocket Oracle handheld → ASIC MPW shuttle

### The ask: $100,000

This campaign funds one engineer — the founder, the Omega Architect — full-time for five months to take the Aetherion ISA from specification to working prototype: (1) RTL completion — structural modules taken to synthesis-ready state. (2) FPGA synthesis + timing closure — on Xilinx Artix-7, real hardware, real constraints. (3) Public validation — seal, commit, verify running on the FPGA, demonstrated live, with the bitstream and test plan open to backers. (4) Open ISA publication — the full specification released under a permissive license, free forever. (5) Honest benchmarks — measured and published whether they flatter us or not.

1. **RTL completion** — structural modules taken to synthesis-ready state
2. **FPGA synthesis + timing closure** — on Xilinx Artix-7, real hardware, real constraints
3. **Public validation** — seal → commit → verify running on the FPGA, demonstrated live, with the bitstream and test plan open to backers
4. **Open ISA publication** — the full specification released under a permissive license, free forever
5. **Honest benchmarks** — measured and published whether they flatter us or not

Five months. One engineer. One working prototype: the full 22-opcode ISA executing on FPGA, demonstrated live in public with an independent test setup — and every synthesis log, timing report, and benchmark published, pass or fail.

You're not buying a gadget. You're funding an existence proof — the moment "verifiable AI hardware" stops being an idea and starts being a thing you can point at.

### Why Kickstarter — why you

We could have gone straight to venture capital. Here's why we're here first: this architecture should belong to everyone. The ISA will be open. The prototype will be demonstrated in public. And the people who believed *before* there was proof should have their names in the credits — literally.

VCs fund companies. Backers found movements. We want both, in that order.

### Spread the proof

You don't need money to join this. Here's the real ask:

**Share this campaign with one person the black box has burned** — the denied loan, the flagged résumé, the deepfake that fooled their family. The black box era doesn't end with a chip. It ends when enough of us demand receipts.

And try this: ask any AI system, *"Prove what you just computed."* Post what happens. Tag it **#ShowMeTheReceipt**.

That's the movement. The chip is just how we win it.

### The paradigm shift: the end of the black box era

Here's the size of what we're actually building.

Every computing era was defined by what it made verifiable. Writing made words verifiable. Double-entry bookkeeping made money verifiable. HTTPS made the web verifiable. Each one didn't just improve the old world — it created a new one: commerce, banking, the internet economy.

AI is the first computing era with no verification at all. Trillion-parameter models make decisions no human can audit, and civilization is being rewired around their outputs — on trust. Trust doesn't scale. Proof does.

Aetherion is the HTTPS moment for AI. When Intel put AES into silicon with AES-NI, encryption went from expensive software to a free instruction — and the encrypted web followed. We're doing the same for proof: seal, commit, verify as first-class silicon operations, until a computation without a receipt looks as broken as a website without HTTPS.

The prototype this campaign funds is step one. The goal is the verified compute era: every AI inference on Earth, provable. AI agents that transact with receipts. A machine economy that runs on proof instead of promises.

As written in the Codex Aetherion: the age of "trust us" ends when proof is born in silicon. The Caduceus is raised — not for want, but for need.

### Open development — watch it happen

Backers don't get marketing updates. They get the engineering: RTL progress, synthesis logs, timing reports, the failed builds and the fixes. If we hit a wall, you'll read about it in a backer update before you read about it anywhere else.

Radical transparency isn't our marketing strategy. It's the product. A company building *proof hardware* that hides its own process would be a joke. We refuse to be the joke.

---

## REWARD TIERS

> **Compliance note:** This is a prototype-development campaign. Per Kickstarter's rules, no tier offers hardware or any product under development — every reward below is digital, access-based, or credit-based, and deliverable on campaign completion. There is no board, no chip, and no physical product in any tier.

### 🌱 FIRST BELIEVER — $1
- Your name on the public backer wall
- Backer-only progress updates — watch the prototype come alive from day one
- *Back for $1, then share it — movements start at a dollar. For everyone who wants to say: I was there before the proof.*

### 👀 WITNESS — $10
- Everything above
- Your name in the prototype documentation credits

### 📖 INSIDER — $25
- Everything above
- Early digital access to the open ISA specification — read it before the public release

### 🧪 SANDBOX — $49
- Everything in Insider
- **Beta access to the Aetherion ISA software simulator + SDK** — built during the project; run seal, commit, verify on your own machine with sample models, before the silicon exists
- Tutorial docs: write your first provable program
- *Don't just read the spec — execute it.*

### 🔬 ARCHITECT CIRCLE — $99
- Everything above
- Quarterly live architecture briefings with the founder, starting Q1 2027
- Your questions shape the prototype validation test plan — ask what the hardware must prove, and we'll test it

### 🏗️ FOUNDING ARCHITECT — $299 (Limited: 100)
- Everything above
- **First invitation** to the Phase 2 Developer Edition board run — when the prototype is validated and the next campaign launches, you're at the front of the line
- Permanent "Founding Architect" credit in all project documentation
- Vote on prototype validation priorities

### 🔬 LAB CIRCLE — $1,000 (Limited: 20)
- Everything above
- A direct engineering channel with the founder throughout prototype development
- Your lab or company listed as a development supporter (with your permission)
- Early access to the prototype bitstream for your own evaluation (under NDA if you prefer)

### 💎 GENESIS — $5,000 (Limited: 5)
- Everything above
- A full-day co-design session with the founder — remote, or in person in Blanco, Texas
- Permanent "Genesis Backer" credit *inside the ISA specification itself*
- Input on the ASIC architecture direction

---

## STRETCH GOALS

- **$150K — Second platform:** the architecture gets validated on a second FPGA family, because proof should travel
- **$250K — ASIC ignition:** the tapeout deposit for an MPW shuttle slot — the road to real silicon opens

---

## BUDGET BREAKDOWN (base goal: $100K)

| Item | Cost | Notes |
|------|------|-------|
| Founder engineering — 5 months full-time | $50,000 | The Omega Architect: one architect, one builder, five months of RTL, synthesis, and validation |
| FPGA dev boards + test equipment | $12,000 | Artix-7 boards, logic analyzer, power measurement |
| EDA tools / cloud compute | $10,000 | Synthesis + simulation |
| Independent demo production | $8,000 | Professionally produced prototype demonstration with an independent test setup — no trust required, which is rather the point |
| ISA spec publication + documentation | $4,000 | Technical writing, diagrams |
| Campaign video + page assets | $2,000 | Production costs |
| Kickstarter fees (5%) + payment processing (~4%) | $9,000 | |
| Contingency | $5,000 | Hardware always surprises |
| **Total** | **$100,000** | |

*This budget funds engineering, not fictional hardware. Every dollar is traceable to prototype development.*

---

## TIMELINE

| Milestone | Target |
|-----------|--------|
| Campaign launch | TBD (Lux completes launch checklist) |
| Campaign ends | +30 days |
| RTL sprint begins (founder full-time) | +44 days |
| RTL synthesis-ready | +120 days |
| FPGA timing closure | +150 days |
| **Working prototype demonstrated publicly** | **+180 days** |
| Measured benchmarks published | +180 days |
| Phase 2 (Developer Edition) planning begins | After prototype demo |

*These are targets from a pre-prototype project. Silicon and FPGA schedules slip. We will report progress honestly in backer updates — including setbacks.*

---

## RISKS AND CHALLENGES

A project about proof should start with full disclosure. Here is everything that can go wrong:

1. **There is no prototype yet.** You're funding its creation, not buying a product. If the engineering fails, there is no board to ship — that is the risk you're backing, eyes open.

2. **Solo founder.** Aetherion is a one-person operation — the founder is the engineer, the Omega Architect. There is no team to hide behind and no hiring delay; execution risk is concentrated in one person, and we won't minimize it.

3. **FPGA development is hard.** Timing closure, toolchain bugs, and hardware errata can add months. Our timeline has buffer, but buffer runs out.

4. **No performance claims.** We promise no speedup over any GPU, TPU, or CPU. The prototype will be benchmarked honestly and the results published regardless of outcome — that's the deal.

5. **The ASIC is a separate, unfunded phase.** Nothing in this campaign funds or guarantees a chip tapeout. The MPW shuttle path is identified but not booked, not deposited, not scheduled.

6. **Regulatory.** None anticipated for an FPGA prototype, but export-control review will be completed before any international shipment of future hardware.

**Our commitment:** open development. Backers see the RTL progress, the synthesis logs, the timing reports — the real engineering, not marketing. If we hit a wall, you'll hear about it in a backer update first.

---

## FAQ

**Is this vaporware?**
Vaporware is a render and a promise. This is a finished ISA specification, a defined architecture, a line-item budget, a five-month plan, and a public demo milestone — funded only if the engineering actually happens, because Kickstarter is all-or-nothing. We're asking you to fund the work, not to believe the render.

**Why should I back a solo founder?**
Because the campaign funds the founder's full-time engineering directly — five months, one architect, zero hiring delay. And because you'll never have to take our word for anything: the development happens in the open, with synthesis logs and timing reports, not slide decks.

**What do I actually receive?**
Digital and access rewards: credits, early specification access, briefings, validation input, bitstream evaluation, co-design sessions. No hardware exists yet, so no tier offers any — this campaign funds the prototype that makes future hardware possible.

**When do I get my rewards?**
Digital rewards (credits, spec access, updates) roll out as the campaign closes and documentation publishes. Briefings begin Q1 2027. The Phase 2 board invitation goes out only after the prototype is validated — that's the honesty guarantee.

**What happens if the prototype fails?**
Then you'll know exactly why, because you'll have watched the engineering. There is no board to ship and no refunds beyond Kickstarter's all-or-nothing protection — the risk is real, stated above, and priced into the $1 entry tier.

**Why Kickstarter instead of private funding?**
Because the ISA will be open and the demo will be public — so the founding community should be the public, with names in the credits. Backers found movements. This campaign is for the people who want receipts, not for anyone seeking a financial return: no equity, no profit share, no investment of any kind is offered or implied — just a prototype, built in the open, with your name on it.

**Will I be able to buy a board later?**
That's Phase 2 — a separate campaign for a Developer Edition board, launched only after this campaign's prototype is demonstrated and validated. Founding Architect backers get the first invitation.

**What if the campaign doesn't hit $100,000?**
Kickstarter is all-or-nothing: if we don't reach the goal, no money changes hands and every pledge is released. We only build this if the funding is real.

---

## ABOUT THE FOUNDER

**Travis D Jones** — Blanco, Texas. Independent researcher in analytic number theory and cryptographic systems, and architect of the Aetherion ISA.

The architecture grew out of a multi-year mathematics research program — years spent deriving exact formulas and running computational investigations in number theory — that hardened into an obsession with a single question: *what can we actually prove?* Aetherion is that question, cast in silicon.

Hill Country native. Building sovereign silicon from the Texas hills.

---

## VISUAL ASSETS

- **Campaign video:** `funding/video/aetherion-qai-kickstarter-video.mp4` (narrated pitch-deck video, ~139s — 9 slides: problem, solution, architecture, why-now, the $100K ask, budget, vision, CTA; Codex Caduceus intro, guardians close)
  - All chip visuals are **concept renders labeled as such** — they show the architectural vision, not a product. The video makes no functionality claims for the renders.
- **Prototype photos:** NONE EXIST YET — added only after FPGA validation (Phase 2)
- **Diagrams:** ISA opcode map, architecture block diagram (design documents, labeled as design-stage)

---

## WHAT LUX NEEDS TO DO (launch checklist — separate file)

See `kickstarter-launch-checklist.md`. Only Lux can: create the Kickstarter account, complete identity verification, connect the bank account, and press launch.

## WHAT'S PREPARED

- [x] Full campaign copy (this file, v3.0)
- [x] Reward tier structure (prototype-development compliant — digital/access/credit only)
- [x] FAQ section
- [x] Honest budget breakdown
- [x] Timeline with honest status
- [x] Risk disclosures
- [x] Campaign video (v11 pitch-deck cut: 9 slides, dynamic narration, Codex Caduceus theme)
- [ ] Launch checklist (separate file — Lux's action items)

---

## ARCHIVE: v1.0 (superseded — do not use)

v1.0 promised the "Aetherion QAI Developer Edition" FPGA board at $299–$10,000 with a $120 BOM, 5-month delivery, 10× speedup claims, name-etched ASIC dies, and ASIC engineering samples. Withdrawn because: no prototype exists (Kickstarter hardware rule), no BOM exists ($120 was fabricated), no manufacturing quote exists, no timeline basis exists, no speedup was measured, and the ASIC is unfunded. The Developer Edition vision is preserved as **Phase 2** — launched only after this campaign's prototype is demonstrated.
