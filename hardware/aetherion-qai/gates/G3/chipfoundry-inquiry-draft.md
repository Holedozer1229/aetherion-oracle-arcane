# ChipFoundry.io Shuttle Inquiry — DRAFT
**Status:** Draft for Lux's review. Do NOT send without his approval.

---

**To:** [ChipFoundry contact — get from chipfoundry.io]
**Subject:** MPW Shuttle Slot Inquiry — AI Accelerator Test Chip (SkyWater 130nm)

Hello,

I'm developing an AI accelerator architecture (Aetherion QAI) and am
interested in a slot on an upcoming SkyWater 130nm MPW shuttle via
ChipFoundry.

**Design:**
- Digital ASIC, SkyWater sky130 PDK (open-source, no NDA issues)
- Target area: ~8-10 mm² (within the 10mm² chipIgnite-class budget)
- Content: RISC-style control core + cryptographic seal unit + spectral
  DSP blocks (eigendecomposition accelerator, special function unit)
- RTL: SystemVerilog, currently in simulation; targeting FPGA prototype
  before GDS submission
- Tool flow: OpenROAD/LibreLane (open-source) for P&R

**Questions:**
1. What is the next available shuttle with submission deadline and expected
   die delivery date?
2. Current pricing for 10mm² including packaging (QFN) and evaluation boards?
3. Is the Caravel harness required, or can we submit a standalone macro?
4. What DRC/LVS sign-off is required before submission?
5. Lead time from GDS submission to packaged parts?

**Timeline:** We're completing FPGA validation now and targeting GDS
readiness in 4-6 months.

Thank you,
Travis D Jones
Founder & Architect, Aetherion
sphinxqasi@gmail.com

---

**Notes for Lux:**
- Get the actual contact email from https://chipfoundry.io
- Customize the area estimate after RTL synthesis (we don't know the real
  area yet — 8-10mm² is a guess for the EDGE subset)
- Consider also inquiring with the Cadence+SkyWater MPW program as a backup
- The "spectral DSP blocks" language is honest — they're in the RTL as stubs
  and will be functional models by GDS time
