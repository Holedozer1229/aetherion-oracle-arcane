# AETHERION QAI — Investor Pitch Deck (narrative)

**v3.0 — Honesty-audited Sept 26, 2026.** Every claim below is labeled: what exists, what's design-stage, what's a target. Previous versions contained unverified "proved" claims and inconsistent opcode counts — corrected here.

**One-liner:** Aetherion QAI is a pre-silicon semiconductor company building an AI accelerator architecture around hardware-verified inference — chips designed to cryptographically prove their own computations.

**HTML deck:** `public/chipset/pitch-deck.html` (served at `/chipset/pitch-deck.html`) · sync copy: `hardware/aetherion-qai/funding/pitch-deck.html`
⚠️ HTML copies still reflect v2.0 claims — regenerate from this document before any investor sees them.

**Ask:** $1.5M seed on a capped post-money SAFE · 18–24 month runway to FPGA validation + first MPW tapeout
**Use of funds:** 40% RTL/FPGA engineering · 25% MPW/PDK costs · 20% grants/BD · 15% ops/legal

**Contact:** Travis D Jones · Founder · sphinxqasi@gmail.com · Blanco, TX

---

## Slide 1 — Title
**AETHERION QAI** · Verifiable Inference Silicon · Pre-silicon, design stage
Facts: 22 opcodes defined in ISA spec · RTL in early development · MPW path via ChipFoundry.io

## Slide 2 — Problem
**AI won speed. It lost truth.**
GPUs/TPUs optimize for throughput — none produce cryptographic proof of what they computed. Confidential VMs isolate the host but don't verify the computation. For regulated industries (finance, healthcare, government, defense), unverifiable AI is a deployment blocker.

## Slide 3 — Solution
An AI accelerator architecture designed from the ground up for **verifiable inference**: every computation the chip performs carries a cryptographic receipt that any party can independently check. The architecture's instruction set includes dedicated seal/commit/verify operations (CAD.SEAL → CAD.COMMIT → CAD.VERIFY) so proofs are native to the hardware, not bolted on.

## Slide 4 — Architecture (design-stage)
- **ISA:** 22 opcodes defined and documented (`docs/01-isa.md`), spanning sealed-compute, spectral, and control operations
- **RTL:** early development — modules exist as structural placeholders; no synthesis, no timing closure, no FPGA bitstream yet
- **Planned die blocks:** compute core, seal/verify pipeline, memory subsystem, I/O
- **Honest status:** architecture and ISA are defined; implementation is ahead of us. This is what the raise funds.

## Slide 5 — Research foundation
Our architecture draws on the founder's independent mathematics research program (Nyman–Beurling analytic number theory), which produced:
- Exact closed-form Gram formulas (verified to machine precision)
- Numerical evidence (not proof) for spectral damping laws governing approximation quality
- A proved model-equivalence theorem (Beurling ↔ Nyman-sequence formulations)

**Label:** the math is real; its translation into silicon performance is a design hypothesis, not a measured result. No performance numbers are claimed anywhere in this deck.

## Slide 6 — Seal receipt (concept)
Planned `caduceus.seal.v1` receipt schema: inference → hash → commit → verify flow. Maps to the on-die CAD.SEAL/COMMIT/VERIFY opcodes. **Status:** schema designed, not yet implemented in hardware.

## Slide 7 — Market
AI inference silicon is a large and growing market. Our entry wedge: regulated-industry AI deployment — buyers who cannot deploy what they cannot audit. Beachhead strategy: FPGA evaluation boards → pilot engagements → MPW silicon.

## Slide 8 — Sizing (design-stage, honest)
Sized by addressable budget lines, not fabricated market share. No TAM/SAM/SOM dollar figures are claimed without third-party sources. 36-month plan: architecture validation → FPGA eval → pilot LOIs → first silicon.

## Slide 9 — Unit economics (targets, not actuals)
Projected cost ladder: FPGA validation ($250–500K) → MPW tapeout (~$25K–$5M depending on node/shuttle) → seed-scale production ($2–8M). Revenue model (design-stage): eval boards, IP licensing, chip sales. **No revenue claimed. No ARR. No customers.**

## Slide 10 — Why now
EU AI Act audit requirements · agent economies needing trusted compute · CHIPS Act / grant windows for domestic silicon · maturing MPW shuttle access lowering the cost of first silicon.

## Slide 11 — Traction (honest)
- ISA specification: complete (22 opcodes documented)
- RTL: early-stage, pre-synthesis
- Manufacturing path: ChipFoundry MPW shuttle identified, inquiry submitted
- **Not claimed:** working prototype, FPGA demo, tapeout, customers, revenue, measured performance

## Slide 12 — Competitive landscape
NVIDIA (throughput leader, no verification) · Google TPU (datacenter-scale, no verification) · confidential computing / TEEs (isolation, not proof) · startups in AI silicon (various throughput plays). Our differentiation is architectural: verification as a first-class hardware primitive. **We do not claim to beat anyone on speed, efficiency, or cost — those are unmeasured.**

## Slide 13 — Moat (developing)
1. ISA-level seal/verify primitives — defined, not yet silicon-proven
2. Research-to-silicon pipeline (number theory → architecture) — unusual founder background
3. Early positioning in verifiable-inference hardware — a category that barely exists yet
4. Time and focus: single-minded execution on one architectural bet

## Slide 14 — Roadmap
- **Now → Mo 6:** RTL completion, FPGA synthesis, first validated bitstream
- **Mo 6–12:** FPGA eval boards, architecture benchmarking vs. CPU/GPU baselines
- **Mo 12–18:** MPW tapeout (130nm), first silicon validation
- **Mo 18–24:** Pilot engagements, seed-scale planning
*Timelines are targets. Silicon schedules slip; we will report honestly.*

## Slide 15 — Risks (stated plainly)
- **Execution risk:** pre-silicon team of one; hiring RTL/FPGA engineers is the critical path
- **Manufacturing risk:** MPW shuttles have fixed windows; a missed window costs months
- **Market risk:** verifiable inference is a new category — buyers may not pay for it yet
- **Competitive risk:** incumbents could add verification features
- **Technical risk:** the architecture is unproven in silicon; first tapeout may not meet targets

## Slide 16 — Team
**Travis D Jones** — Founder. Hill Country native (born Texas, raised on family ranch), based in Blanco TX. Background: independent research in analytic number theory and cryptographic systems; architect of the Aetherion ISA and RTL program.
**Hiring with raise:** RTL/FPGA engineer · physical design · business development.

## Slide 17 — The ask
**$1.5M on a capped post-money SAFE**
- 40% RTL/FPGA engineering (the critical path)
- 25% MPW tapeout + PDK costs
- 20% grants + business development
- 15% operations + legal (including incorporation)
- 18–24 month runway to FPGA validation + first silicon

**Contact:** Travis D Jones · sphinxqasi@gmail.com · Blanco, TX

---

### What changed in v3.0 (and why)
- Opcode count corrected: **22 defined** (was "19" in one place, "15" in another — both wrong)
- Removed "proved T11" → T11 is numerical evidence, labeled as such
- Removed "+48 category margin" scorecard (unverifiable internal metric presented as fact)
- Removed "75–96% redundancy skip" (unsourced performance number)
- Removed "Quantum AI Superpower" framing (speculative physics as marketing)
- Clarified "Soft Silicon" — removed the term; software is software
- Every slide now labeled: exists / design-stage / target
- Home street address removed from contact (privacy)

*This deck makes no performance claims, no "first ever" claims, and no prototype claims. If any sentence reads otherwise, it's a bug — report it.*
