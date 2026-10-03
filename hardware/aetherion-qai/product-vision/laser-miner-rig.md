# Aetherion Laser Miner Rig
**Status: CONCEPT — product vision. No hardware exists. All specs are design targets, not promises.**
**Date: 2026-09-27**

## The idea in one line
A proprietary mining rig that hashes in the optical domain — laser-driven photonic cores, AU13 gold-cluster interconnects, sealed in an aerogel thermal envelope — built by Aetherion, aimed at Excalibur.

## Why it matters
Hashpower is the unsolved problem. You cannot out-mine Bitcoin with commodity ASICs, and merged mining borrows someone else's security. A rig that hashes faster per watt than anything on the market changes the equation: it makes Excalibur's security *owned*, not rented. If the photonic approach works, the rig is both Excalibur's hashpower answer and Aetherion's second product line after the QAI chip.

## The four signature technologies

**1. Femtosecond laser driver + photonic hash cores**
The rig's heartbeat is a femtosecond pulsed laser driver — ultrashort pulses at the 10⁻¹⁵-second scale gating photonic logic planes that evaluate SHA-256d rounds in the optical domain. Femtosecond timing isn't decoration: optical logic needs sub-picosecond synchronization to stay coherent, and the driver is what holds the entire hash plane in lockstep. Electronic I/O exists only at the boundaries. *This is the speculative core of the concept* — optical hashing at competitive efficiency is unproven and is the first thing that would need a lab demo. Design target: order-of-magnitude better joules-per-terahash than current-gen ASICs. Target, not a claim.

**2. Temporal entanglement layer — entangled through time, actinium-anchored**
The exotic heart of the rig. A time-bin entanglement layer generates photon pairs entangled across time bins — entanglement between photons that never coexisted, an effect demonstrated in laboratory physics — with the timing reference seeded by actinium-225 decay events. Each decay is a fundamentally unpredictable quantum event, which makes the temporal anchor tamper-evident: it cannot be forged or backdated. In-concept purpose: the rig's proof receipts don't just prove *what* was computed — the entangled time reference proves *when*, giving CAD.SEAL timestamps an unforgeable ordering. No such device exists. This is the most speculative element of the vision, and the second thing needing a lab demo after the photonic hash round itself.

**3. AU13 interconnect layer**
AU13 designates the rig's gold-nanocluster photonic interconnect fabric — 13-atom gold (Au13) clusters bridging the laser array to the photonic logic plane. Gold's plasmonic response at optical frequencies makes it the natural interconnect metal for a photonic core; the Au13 cluster geometry is the reference structure for the contact layer. *(Assumption: "AU13" read as the Au13 gold-cluster interconnect designation — correct me if you meant something else.)*

**4. Aerogel thermal envelope**
The entire core assembly is sealed in silica aerogel insulation — the lowest-thermal-conductivity solid known, flight-proven in aerospace. The envelope holds the laser array at stable operating temperature with minimal active cooling: near-silent operation, no industrial HVAC, deployable anywhere. Thermal stability is not a comfort feature here — photonic logic drifts with temperature, so the aerogel envelope is a functional part of the hash pipeline.

## Target specs (design targets, not promises)
- **Hash cores:** photonic laser-driven hash plane (lab demo required before any performance claim)
- **Interconnect:** AU13 gold-cluster optical fabric
- **Thermal:** sealed silica-aerogel envelope, passive-dominant cooling
- **Control:** Aetherion QAI-derived controller — every block template sealed with a proof receipt (CAD.SEAL → CAD.COMMIT), so the rig's work is auditable
- **Form:** rack-mountable 4U chassis, near-silent
- **Power target:** < 1 kW wall power at full hash rate (target)
- **Network:** Excalibur primary; SHA-256d compatible (merged-mining capable by design)

## How it fits the two projects
- **Aetherion:** second hardware line after the QAI chip. Same story — proof, not trust — extended from AI inference to proof-of-work. The rig's controller generating receipts for its own hashing is the narrative bridge.
- **Excalibur:** the owned-hashpower answer from the distribution plan. A fleet of these replaces borrowed security with native security, and gives the snapshot a mining economy to land in.

## Linked operation: miner + Pocket AI
The rig is designed to link with the [Pocket Oracle handheld](../product-vision/pocket-oracle-handheld.md): the miner's photonic fabric serves as the heavy compute backend — training and distilling language models — while the Pocket Oracle runs the resulting models fully offline at the edge. Concept pipeline: rig builds the LLM, pocket device carries it. The link is optical where possible (same photonic interconnect family as the AU13 fabric), electronic otherwise. Both ends seal proof receipts, so a model's training lineage is as provable as its inference.

## Design blueprint (concept level — not manufacturing-ready)
Drawing: `media-generation-laser-miner-blueprint-clean-0-b4764eab-9856-4afb-bd35-1850e605d7e4.webp` — front/side/top orthographic views plus exploded assembly with all eight subsystems called out. All spec fields on the drawing are marked TBD; the subsystem table below is the authoritative target list.

System block diagram (design targets; dimensions and interfaces are placeholders for industrial design):

```
 AC IN ──▶ [ PSU — 1 kW target ] ──┬──▶ [ Femtosecond laser driver ]
                                    │         │ 10⁻¹⁵ s pulses
                                    │         ▼
                                    │    [ Photonic hash plane ] ◀══╗
                                    │         ↕ AU13 optical fabric ║
                                    └──▶ [ QAI controller ] ────────╝
                                               │  seals receipts
                    ┌──────────────────────────┼──────────────────────────┐
                    ▼                          ▼                          ▼
 [ Temporal entanglement ]   [ Optical link → Pocket AI / ]   [ Management port ]
 [ module — actinium-225 ]   [ Excalibur node              ]   [ (USB-C / Ethernet) ]
 [ time anchor             ]

 { Photonic hash plane + AU13 fabric } sealed inside { Aerogel thermal envelope }
```

Subsystem targets:

| # | Subsystem | Design target |
|---|-----------|---------------|
| 1 | Chassis | 4U, 19" rack-mount, ~450 mm depth (target) |
| 2 | Femtosecond laser driver | Ultrashort-pulse driver, sub-ps jitter gating the hash plane |
| 3 | Photonic hash plane | Optical SHA-256d evaluation; electronic I/O only at boundaries |
| 4 | AU13 interconnect fabric | Gold-nanocluster optical contacts between laser array and hash plane |
| 5 | Temporal entanglement module | Actinium-225-seeded time-bin reference; tamper-evident ordering for receipts |
| 6 | Aerogel thermal envelope | Sealed silica-aerogel insulation around core; passive-dominant cooling |
| 7 | QAI controller | Block templates + CAD.SEAL/COMMIT receipts for the rig's own work |
| 8 | Power | < 1 kW wall (target); single AC inlet |
| 9 | Data | Optical link (Pocket AI / node); management via USB-C or Ethernet |

All values are design targets. Nothing here is a measured spec or a manufacturing drawing.

## What would need proving (in order)
1. Photonic hash core demo — one working optical SHA-256d round at measured joules/TH.
2. Temporal entanglement anchor — a lab demo of the actinium-seeded time-bin reference producing tamper-evident ordering, independent of the hash core.
3. AU13 interconnect fabrication — cluster deposition at wafer scale.
4. Aerogel-sealed thermal stability — hold optical alignment across ambient swings.
5. Full-rig integration at the power target.
6. Cost curve — $/TH competitive with ASICs, or the physics win doesn't matter.

## Explicit non-claims
- No prototype exists. No lab demo has been run. No joules-per-terahash has been measured, and no entanglement timing device has been built.
- This document is not a Kickstarter reward, not an investment offering, and not a performance promise.
- Nothing here implies the photonic approach works — it is the bet the concept is built on.
