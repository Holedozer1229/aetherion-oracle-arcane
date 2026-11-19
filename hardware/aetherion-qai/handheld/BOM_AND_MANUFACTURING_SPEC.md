# Aetherion Sovereign Handheld (`APO-01` / Aetherion Lex)
## Phase 1 Production Engineering & Bill of Materials (BOM) Specification

**Document Version:** 1.0.0  
**Classification:** Confidential / Sovereign Engineering  
**Target Release:** Q1 2027 (Pilot Batch: 100 units; Production Batch: 1,000 units)  
**Hardware Class:** Sovereign Air-Gapped Deliberation Appliance  
**Target Markets:** Elite Legal Chambers, M&A Investment Banks, Corporate Boardrooms, Defense / Diplomatic Couriers  

---

## 1. Executive Summary & Product Architecture

The **Aetherion Sovereign Handheld (`APO-01`)** is an air-gapped, zero-cloud artificial intelligence deliberation appliance. It allows high-stakes decision-makers (dealmakers, general counsels, board directors) to interrogate complex 1,000-page transaction documents, draft sensitive clauses, and compute hostile takeover defenses with zero risk of cloud leakage, subpoena discovery, or network eavesdropping.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   AETHERION APO-01 SOVEREIGN CHASSIS                   │
├────────────────────────────────────────────────────────────────────────┤
│  [ MECHANICAL SLIDE KILL-SWITCHES ]  --> Physically cuts VCC rails     │
│  ├── Switch 1: Optical Sensors & Microphones (Power Gate Cutoff)       │
│  └── Switch 2: RF Transceivers (Wi-Fi 6E, Bluetooth 5.3, Cellular)     │
├────────────────────────────────────────────────────────────────────────┤
│  [ INTEGRATED FARADAY SHIELDING ]    --> Beryllium-Copper Gasketing    │
│  └── Internal Mu-Metal & Copper-Nickel Cage (-85 dB attenuation)       │
├────────────────────────────────────────────────────────────────────────┤
│  [ LOCALIZED HIGH-DENSITY COMPUTE CORE ]                               │
│  ├── SoC: Rockchip RK3588S (8-Core CPU: 4x A76 @ 2.4GHz + 4x A55)      │
│  ├── NPU: 32 TOPS Local Neural Processing Subsystem (Hailo-8 / NPU33)  │
│  ├── RAM: 32 GB LPDDR5x (8533 MT/s, 68.2 GB/s Bandwidth)              │
│  └── Storage: 512 GB UFS 3.1 NVMe Encrypted Solid-State Flash          │
├────────────────────────────────────────────────────────────────────────┤
│  [ HARDWARE QUANTUM ENTROPY ANCHOR ]                                   │
│  └── ID Quantique Quantis QRNG-01 (Continuous 16 Mbps True Entropy)   │
├────────────────────────────────────────────────────────────────────────┤
│  [ CRYPTOGRAPHIC TAMPER REACTIVE ZEROIZATION ]                         │
│  └── Active Conductive Mesh Enclosure + Battery-Backed Key Wipe (<10ns)│
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Complete Bill of Materials (BOM) — 1,000 Unit Production Run

| Item # | Subsystem | Description / Component | Manufacturer / MPN | Qty | Unit Cost (100) | Unit Cost (1,000) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | **Chassis** | Unibody CNC Grade 5 Titanium (Ti-6Al-4V), bead-blasted, PVD dark slate finish | Custom / CNC Precision | 1 | $245.00 | $165.00 |
| **02** | **Display** | 5.8-inch AMOLED 1080×2400, 120Hz, 1200 nits, high-contrast monochrome mode | Samsung Display / AMS581 | 1 | $78.00 | $58.00 |
| **03** | **Cover Glass** | Monocrystalline Synthetic Sapphire Crystal window (Mohs 9 hardness) | Custom / Precision Optics | 1 | $38.00 | $24.00 |
| **04** | **Mainboard** | 10-Layer Any-Layer High-Density Interconnect (HDI) PCB, immersion gold | Custom PCB / Shennan | 1 | $42.00 | $26.00 |
| **05** | **SoC** | Rockchip RK3588S (8-core 64-bit ARM, 8nm process) | Rockchip / RK3588S | 1 | $65.00 | $52.00 |
| **06** | **NPU Engine** | 32 TOPS Tensor Co-Processor M.2 / BGA module | Hailo / Hailo-8 M.2 Key-M | 1 | $110.00 | $88.00 |
| **07** | **System RAM** | 32 GB LPDDR5x SDRAM (2× 16GB dual-channel PoP) | Micron / MT62F2G64D4 | 1 | $72.00 | $56.00 |
| **08** | **Storage** | 512 GB UFS 3.1 High-Speed Encrypted Flash Storage | Kioxia / THGAF8G9T43BAIR | 1 | $48.00 | $35.00 |
| **09** | **QRNG Chip** | True Quantum Random Number Generator (Vacuum Shot Noise) | ID Quantique / Quantis-01 | 1 | $19.50 | $13.50 |
| **10** | **Kill Switches** | High-reliability dual-pole single-throw (DPST) mechanical gold-contact slide | C&K Components / SS3-12 | 2 | $6.80 | $4.20 |
| **11** | **Power Gates** | Low $R_{DS(on)}$ P-Channel Power MOSFETs (isolated rail cutoff) | Texas Instruments / CSD25402 | 4 | $3.20 | $1.80 |
| **12** | **Battery** | 6,200 mAh High-Density Silicon-Carbon Li-Polymer (3.85V, 23.87 Wh) | Amprius / ATL Custom | 1 | $42.00 | $29.00 |
| **13** | **PMIC & Charger**| Fast-charge USB-C PD 3.0 (45W) Battery Management Subsystem | TI / BQ25792 + TPS6594 | 1 | $14.50 | $9.80 |
| **14** | **Thermal** | 0.4mm Ultra-thin sintered copper vapor chamber + graphene thermal sheets | Boyun / Custom VC-01 | 1 | $18.00 | $12.50 |
| **15** | **Faraday Shield**| Beryllium-Copper fingerstock gaskets + Mu-Metal inner barrier | Laird Technologies | 1 | $15.00 | $9.50 |
| **16** | **Anti-Tamper** | Flexible conductive active serpentine mesh + tamper detection MCU | Custom / STMicro STM32L0 | 1 | $11.00 | $7.20 |
| **17** | **Connectors** | Hermetically sealed IP68 USB-C 3.2 Gen 2 (10 Gbps) port with TVS ESD | Amphenol / 12401610E4#2A | 1 | $5.20 | $3.40 |
| **18** | **Passives/Misc** | Capacitors, inductors, clock oscillators, chassis screws, thermal paste | Various (Murata, TDK) | 1 | $16.00 | $11.00 |
| **19** | **Assembly/Test**| SMT assembly, 5-axis CNC machining, optical inspection, functional burn-in | Turnkey Contract Manuf. | 1 | $85.00 | $58.00 |
| **20** | **Packaging** | Pelican-style waterproof hard case, CNC foam insert, braided USB-C cable | Custom Rugged Pack | 1 | $32.00 | $21.00 |
| **TOTAL** | — | **Fully Burdened Production Unit Cost (COGS)** | — | — | **$903.20** | **$694.90** |

### Unit Economics Summary:
* **Production Cost (COGS):** **$694.90**
* **MSRP (Retail Price):** **$2,499.00**
* **Gross Profit per Unit:** **$1,804.10**
* **Gross Profit Margin:** **72.2%**
* **1,000-Unit Batch Revenue:** **$2,499,000**
* **1,000-Unit Batch Gross Profit:** **$1,804,100**

---

## 3. Physical Hardware Kill-Switch Isolation Circuit

Software switches cannot be audited by a defense inspector or opposing counsel. The `APO-01` features **mechanical slide cutoffs** that physically disconnect the power delivery traces:

```
                  +3.3V System Rail
                         │
                         ▼
             [ P-Channel Power MOSFET ]  (TI CSD25402)
                   Gate  │  Drain
            ┌────────────┴────┬─────────────┐
            │                 │             │
      [ 100k Pullup ]         │             ▼
            │                 │     [ Microphone Pre-Amp & VCC ]
            ▼                 │     (Hardware unpowered: 0V)
   [ Mechanical Switch ]      │
      (Gold Contacts)         ▼
            │            [ RF Front-End Transceiver VCC ]
            ▼            (Wi-Fi / BT / Cellular unpowered: 0V)
           GND
   (Switch Open = Gate High = MOSFET OFF = Absolute 0V to Peripherals)
```

1. **Microphone & Camera Cutoff**: Sliding switch to "SAFE" breaks the circuit to the internal microphone pre-amplifier and image sensor power rail. No audio can be captured regardless of firmware exploit.
2. **RF Radio Cutoff**: Sliding switch to "AIR-GAP" physically isolates the Wi-Fi/Bluetooth power amplifier (PA) and baseband radio. The device is completely radio-silent.

---

## 4. Software Stack & Air-Gapped Firmware Architecture

The operating system is purpose-built for zero leakage and instant cryptographic attestation:

```
┌────────────────────────────────────────────────────────┐
│ APPLICATION LAYER: Aetherion Sovereign Deliberation UI │
│ • Document Analysis (PDF / DOCX 1,000-page data rooms) │
│ • Proof-of-Deliberation Merkle Seal Generator          │
│ • Quantum Aetherion Assembly Studio (Local VM)         │
├────────────────────────────────────────────────────────┤
│ INFERENCE RUNTIME: Optimized Llama.cpp / ONNX          │
│ • Models: Aetherion Lex-8B (4-bit Q4_K_M quantized)   │
│ • Context Window: 32,768 tokens                        │
│ • Execution Speed: 16.4 tokens/second on NPU33         │
├────────────────────────────────────────────────────────┤
│ AUDIT & LEDGER DAEMON: Aetherion Merkle Audit Engine   │
│ • Real-time SHA-256 turn-by-turn state root hash       │
│ • Proof-of-Memory (PoM) non-Hermitian validation       │
├────────────────────────────────────────────────────────┤
│ KERNEL LAYER: Hardened Sovereign Linux (dm-verity)     │
│ • Read-only cryptographically signed root filesystem   │
│ • LUKS2 AES-XTS-512 encrypted data partition           │
│ • Disabled network stack when hardware switch is off   │
└────────────────────────────────────────────────────────┘
```

---

## 5. Anti-Tamper & Cryptographic Zeroization

To defend against physical theft, forensic memory probing, or state-sponsored confiscation:
1. **Active Enclosure Mesh**: An ultra-fine conductive serpentine trace lines the inner shell. Any drill penetration, casing separation, or prying action interrupts continuity.
2. **Sub-10ns Key Wipe**: Upon tamper detection, a dedicated low-power supervisor MCU (STM32L0) instantly dumps charge from the volatile battery-backed key registers, destroying the Master Decryption Key in less than **10 nanoseconds**.
3. **No Key Recovery**: Without the volatile key, all on-board flash data (UFS 3.1) is mathematically unrecoverable white noise.

---

## 6. Manufacturing & Production Roadmap

* **Phase 1A (Months 1–2): Engineering Verification Test (EVT)**
  * Assemble 10 units on standard development SoMs (RK3588S EVB + Hailo-8 M.2).
  * Validate thermal dissipation of the copper vapor chamber under 100% NPU load.
  * Verify RF attenuation of the internal Faraday gasketing in an anechoic chamber.
* **Phase 1B (Months 3–4): Design Verification Test (DVT)**
  * Mill 50 unibody Grade 5 Titanium chassis via 5-axis CNC.
  * Execute drop tests, thermal cycling (-10°C to +50°C), and switch cycle endurance (100,000 actuations).
  * Deploy pilot devices to select partner law firms and boardroom directors.
* **Phase 1C (Months 5–6): Production Verification Test (PVT) & Commercial Run**
  * SMT tooling lock and pilot batch of 500–1,000 commercial units.
  * Fulfillment to enterprise pre-orders at $2,499/unit with $499/month offline model update subscriptions.
