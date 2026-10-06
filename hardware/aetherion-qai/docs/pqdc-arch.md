# PQDC: Personal Quantum Data Center

*2026-10-06. Status: executable orchestration spec (`ternary/pqdc.py`);
9-job day verified end to end.*

## 1. What it is

Your own quantum data center. Not time on someone's cloud — a desk-side
tower of qutrit blades you own, scheduled across three time axes,
with every job sealed and verifiable on your handheld.

## 2. Hardware

| Unit | Spec |
|---|---|
| **Blade** | 12-qutrit trapped-ion QPU + Sphinx-3 QCU + photonic interconnect (optical link port) |
| **Chassis** | 4-blade desk tower, aerogel thermal envelope (per the Laser Miner blueprint's thermal design language) |
| **Terminal** | Aetherion One handheld — operator console + trust anchor |
| **Fabric** | Optical links between blades; seal chain as the logical bus |

Trapped-ion qutrits are the physical bet: natural 3-level systems, no
room-sized dilution fridge — the thing that makes "personal" plausible.

## 3. The scheduler: TDM in production

Every job displaces to a **(blade, time_axis)** coordinate:

```
job j  →  blade (j mod B), time_axis (j mod 3)
```

The TDM's three time axes aren't metaphor — they are the scheduling
dimensions. The temporal merge (partition/vote) becomes the result
reducer: partition-merge for sharded workloads, vote-merge for
replicated critical jobs. Tonight's verified run: 9 jobs (6 weighings,
3 Bell tests) across 3 blades × 3 axes.

## 4. The ledger

Each job is sealed at its blade; the day's jobs chain into a batch
seal. The handheld verifies the batch: one VERIFIED covers the whole
data center's day. The seal chain is the PQDC's storage — an
append-only, offline-verifiable ledger of everything the machine ever
computed.

## 5. Product shape

- **PQDC-4** (4 blades): the desk tower. Start with 1 blade, scale to 4.
- **Aetherion One**: ships with every chassis — the terminal and the
  trust anchor.
- **Positioning**: the mainframe → PC transition, replayed for quantum.
  Cloud quantum is the mainframe era; PQDC is the personal computer era.

## 6. Roadmap

1. ✔ Orchestration emulator + verified 9-job day.
2. → Blade RTL: QCU sequencer + trapped-ion control interface.
3. → PQDC-1 single-blade dev chassis (FPGA QCU, simulated QPU).
4. → Trapped-ion qutrit hardware partnership.
5. → PQDC-4 production tower + Aetherion One bundle.
