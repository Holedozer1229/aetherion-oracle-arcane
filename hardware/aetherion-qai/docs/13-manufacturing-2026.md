# MPW Shuttle Options — Updated September 2026
## Post-Efabless Reality Check

**CRITICAL UPDATE:** Efabless went out of business (Feb 2025). The chipIgnite
program referenced in older docs is **defunct**. Do not plan around it.
The ex-Efabless team launched **ChipFoundry.io** as the successor.

## Current Options (verified Sept 2026)

### Tier 1: Proof-of-concept (sub-$15k, SkyWater 130nm)

| Provider | Process | Area | Price | Status |
|----------|---------|------|-------|--------|
| **ChipFoundry.io** | SkyWater sky130 | 10 mm² | ~$10k | **ACTIVE** — runs CI2605/CI2609/CI2612 shuttles, Caravel-based. Successor to chipIgnite. |
| **Cadence + SkyWater MPW** | SkyWater sky130 | Design block | $10k–$12k | **ACTIVE** — periodic shuttles, Jan 2026 deadline passed, check for next |
| **Tiny Tapeout** | SkyWater sky130 / IHP sg13g2 | ~160×100 µm tile | ~€70/tile | **ACTIVE** but **TOO SMALL** for AQAI — only for tiny test circuits |
| **IHP Open MPW** | ihp-sg13g2 130nm SiGe | Varies | Check | **ACTIVE** — SwissChips initiative, good for RF/mixed-signal |

**Recommendation for AQAI:** ChipFoundry is the direct chipIgnite replacement.
10mm² at ~$10k fits an EDGE-subset test chip (CORE-Ω + IOC minimum, per G4).

### Tier 2: Production-candidate (advanced nodes)

| Provider | Process | Notes |
|----------|---------|-------|
| **MOSIS 2.0** (USC ISI) | GlobalFoundries 130nm + others | Rebooted classic MPW broker |
| **Europractice** | TSMC/GF/ST/UMC/X-FAB (0.35µm → 7nm) | EU-funded, good for SME access |
| **Muse Semiconductor** | TSMC (incl. FinFET MPW) | Broker for university/startup |
| **Direct foundry** | TSMC 28nm/16nm/7nm | Requires volume commitment, $1M+ masks |

### What 130nm Can and Cannot Do

**CAN:** Prove the architecture works in silicon. Validate the seal IOC,
twin-pipe braid, and new spectral units at functional level. Tape-out for ~$10k.

**CANNOT:** Compete with NVIDIA/TPU on AI throughput. 130nm is 20 years
behind leading edge. The AQAI value proposition at 130nm is *architectural
proof*, not performance leadership.

**Path to competitiveness:** 130nm MPW (prove it works) → 28nm/22nm MPW
(prove it performs) → 16nm/7nm production (compete). Each step is 12–24 months
and 10× the cost.

## Updated Gate Plan

### G2 — FPGA prototype (CURRENT FOCUS)
- **Target:** Artix-7 (already selected)
- **Action:** Port all 12-axiom RTL (8 original + 4 new spectral units)
- **Cost:** <$5k (board + tools)
- **Timeline:** 4–8 weeks with dedicated effort
- **Exit:** Seal round-trip demo + spectral unit functional sim

### G3 — Foundry engagement (START NOW, parallel with G2)
- [ ] Contact ChipFoundry.io for CI2612 (or next) shuttle slot
- [ ] Evaluate 10mm² area budget vs. EDGE-subset RTL
- [ ] NDA + PDK access (SkyWater sky130 PDK is open-source — no NDA needed)
- [ ] **DO NOT** pursue Efabless/chipIgnite (defunct)

### G4 — First silicon (MPW)
- **Target:** ChipFoundry CI shuttle, SkyWater 130nm, 10mm²
- **Content:** AQAI-EDGE subset (CORE-Ω + IOC + one spectral unit)
- **Cost:** ~$10k–$15k (shuttle + package + boards)
- **Timeline:** 6–9 months from GDS submission
- **Exit:** Working silicon matching Soft Silicon opcode map

## 90-Day Action Plan

**Days 1–30: FPGA + RTL**
1. Complete RTL for 4 new spectral units (stubs exist, need functional models)
2. Synthesize for Artix-7, fix timing
3. Bring up seal round-trip demo on FPGA

**Days 31–60: Foundry prep**
4. Contact ChipFoundry.io, confirm next shuttle deadline
5. Area estimation: will EDGE-subset fit in 10mm² at 130nm?
6. Begin physical design flow (OpenROAD/LibreLane — open-source, no license cost)

**Days 61–90: Commit**
7. Freeze EDGE-subset RTL for MPW
8. Submit to ChipFoundry shuttle (or hold for next if timing missed)
9. Parallel: grant applications (NSF SBIR, CHIPS Act) for Phase 1 funding

## Budget Summary

| Phase | Item | Cost |
|-------|------|------|
| G2 | Artix-7 board + tools | $3k–$5k |
| G3 | PDK access (sky130 = open) | $0 |
| G4 | ChipFoundry MPW shuttle | $10k–$15k |
| G4 | Package + test boards | $5k |
| **Total to first silicon** | | **$18k–$25k** |

This is **2 orders of magnitude** cheaper than the $0.5–5M in the old docs,
because (a) sky130 PDK is open-source, (b) ChipFoundry pricing is aggressive,
(c) we're doing an EDGE-subset, not the full chipset.

The $0.5–5M figure applies to 28nm+ with commercial EDA tools. For 130nm
proof-of-concept, $25k gets silicon.

## Honesty Statement

- 130nm silicon proves the *architecture*, not market leadership.
- "Most advanced AI chip" is a design goal, not a current claim.
- The 12 axioms are a superset of what fits in 10mm² — the MPW will carry
  a subset (CORE-Ω + IOC + SDU recommended).
- Full 12-axiom silicon at a competitive node is a Series A+ undertaking.
