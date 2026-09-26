# NSF SBIR Project Pitch — Aetherion QAI
**Status: DRAFT — ready for Lux's review and submission**
**Portal:** https://seedfund.nsf.gov/project-pitch/
**Deadline for full proposal (if invited):** November 4, 2026

---

## 1. TECHNOLOGY INNOVATION

**Aetherion QAI is a novel AI accelerator architecture that introduces cryptographic verifiability and spectral-native computation to silicon — two capabilities no existing AI chip provides.**

Current AI accelerators (NVIDIA H100, AMD MI300, Google TPU) are optimized for a single operation: dense floating-point matrix multiplication. This leaves two critical gaps:

1. **No hardware can prove what it computed.** As AI systems are deployed in finance, healthcare, and government — sectors facing the EU AI Act, FDA oversight, and emerging US AI liability frameworks — there is no silicon-level mechanism to cryptographically verify that an inference output corresponds to a claimed model and input. This is a trust gap, not a performance gap.

2. **Spectral and structured-mathematical workloads are poorly served.** Eigendecomposition, lattice basis reduction (post-quantum cryptography), and special-function evaluation are memory-bound and parallelization-hostile on GPU architectures. NVIDIA's cuSOLVER takes ~150ms for a 1024×1024 symmetric eigendecomposition — a workload our architecture targets at ~5ms for the dominant eigenpairs via dedicated hardware.

**Our innovation** is a 12-axiom processor architecture that addresses both gaps:

- **Seal Instruction Oracle (Axiom 8):** A hardware unit that computes a SHA-256 commitment chain over every inference — model weights, inputs, and outputs are cryptographically bound at the silicon level. This enables *verifiable inference*: a third party can confirm what model produced a given output without accessing proprietary weights. No commercial AI accelerator offers this.

- **Spectral Decomposition Unit (Axiom 9):** Dedicated Jacobi-rotation hardware for symmetric eigendecomposition, targeting 10–30× speedup over GPU libraries on partial-spectrum problems (top-k eigenpairs, PCA, spectral clustering).

- **Möbius Orthogonalization Engine (Axiom 11):** Structured QR decomposition exploiting number-theoretic redundancy in lattice bases, projecting 5–20× acceleration for post-quantum cryptographic workloads (Kyber, Dilithium parameter sets).

- **Special Function Unit (Axiom 10) and Adaptive Damping Unit (Axiom 12):** Hardware for exact special-function evaluation (digamma, gamma) and runtime regularization — enabling algorithms that are numerically unstable or computationally prohibitive on conventional accelerators.

The architecture is specified at the ISA level (20 opcodes including CAD.SEAL, CAD.EIG, CAD.MOBIUS, CAD.DAMP), with SystemVerilog RTL in development and an FPGA prototype targeting the Xilinx Artix-7. The design uses the open-source SkyWater 130nm PDK with a planned MPW shuttle submission (ChipFoundry, December 2026 shuttle).

**What makes this NSF-worthy:** This is not an incremental GPU improvement. It is a new *category* of compute — verified cognition silicon — grounded in novel applications of spectral methods, number theory, and cryptographic hardware to AI acceleration. The research questions (hardware-efficient verifiable inference protocols, structured orthogonalization for lattice problems, spectral-domain neural operators) are open problems at the intersection of computer architecture, cryptography, and applied mathematics.

---

## 2. TECHNICAL OBJECTIVES AND CHALLENGES

**Phase I Objective:** Demonstrate the two core innovations — verifiable inference (Seal IOC) and spectral acceleration (SDU) — on FPGA hardware, with measured performance and security characterization sufficient to de-risk a 130nm ASIC tapeout.

**Specific Aim 1: Implement and validate the Seal Instruction Oracle on FPGA.**
- Integrate the SHA-256 commitment chain into the inference datapath on Xilinx Artix-7
- Measure seal overhead: target <1% latency impact on inference throughput
- Demonstrate end-to-end verifiable inference: model → sealed output → third-party verification
- **Technical challenge:** Minimizing the seal unit's area and power overhead while maintaining line-rate commitment. Mitigation: pipelined hash chain design; trade commitment granularity (per-layer vs. per-inference) based on measured overhead.

**Specific Aim 2: Implement and benchmark the Spectral Decomposition Unit on FPGA.**
- Build a parameterized Jacobi-rotation array (target: 64 parallel rotation units)
- Benchmark against cuSOLVER syevd on NVIDIA GPU for 256×256 to 1024×1024 symmetric matrices
- Target: 10× speedup on top-8 eigenpair extraction; characterize accuracy vs. IEEE-754 double precision
- **Technical challenge:** Jacobi rotations are inherently sequential across sweeps; parallelism is limited to within-sweep rotations. Mitigation: mass-gap mode (smallest/largest eigenpairs only) reduces sweep count; fixed-point arithmetic with rigorous error bounds reduces area per rotation unit.

**Specific Aim 3: Tapeout-ready RTL and physical design planning.**
- Complete SystemVerilog RTL for the full 12-axiom architecture
- Run the open-source LibreLane flow (Yosys + OpenROAD) targeting SkyWater sky130
- Achieve DRC/LVS-clean layout for the Seal IOC + SDU subset (~8–10 mm²)
- **Technical challenge:** Timing closure at 130nm for the spectral array. Mitigation: multi-cycle paths for rotation units; target 100 MHz (conservative for sky130).

**Success criteria:** (1) FPGA demonstration of verifiable inference with <1% overhead; (2) measured 10×+ spectral speedup vs. GPU baseline; (3) DRC/LVS-clean GDS for MPW submission. These directly enable a Phase II focused on 130nm silicon validation and commercial partnerships.

**Broader technical risk:** The hypercomplex (octonion) ALU — while architecturally specified — requires further algorithmic research to demonstrate AI workload advantages. Phase I focuses on the seal and spectral units, which have clear benchmarks and customers; the octonion datapath is a Phase II research direction.

---

## 3. MARKET OPPORTUNITY

**The AI accelerator market exceeded $150B in 2025 and is projected to surpass $400B by 2030.** However, Aetherion QAI does not compete directly with NVIDIA on dense training FLOPS — an unwinnable battle. Instead, we target two underserved segments:

**Segment 1: Verifiable / Trustworthy AI Hardware (primary)**
- **Problem:** The EU AI Act (enforcement beginning 2025–2027), proposed US AI liability frameworks, and sector-specific regulations (FDA for medical AI, SOC 2 for enterprise) are creating mandatory requirements for AI auditability. Currently, no hardware provides cryptographic proof of inference.
- **Customers:** Financial services (algorithmic trading audit), healthcare AI (FDA submissions), government/defense (sovereign AI), enterprise AI governance platforms.
- **Market size:** The AI governance market is projected at $15B+ by 2030. Hardware-verified inference is a new category; capturing even 5% represents a $750M+ opportunity.
- **Competitive moat:** Requires silicon-level integration. Cannot be replicated in software. Patent-pending architecture.

**Segment 2: Spectral and PQC Acceleration (secondary)**
- **Problem:** Post-quantum cryptography migration (NIST standards finalized 2024) is driving demand for lattice-based computation acceleration. Scientific computing (computational chemistry, materials science) needs faster eigendecomposition.
- **Customers:** Cloud providers (PQC-as-a-service), national labs, EDA companies, cryptographic hardware vendors.
- **Market size:** PQC hardware market projected $5B+ by 2030; scientific computing accelerators $10B+.

**Go-to-market:** Phase 1 (2027): FPGA-based verifiable inference appliances for financial/government pilot customers. Phase 2 (2028): 130nm ASIC for edge verifiable inference. Phase 3 (2029+): Advanced-node production silicon.

**Traction to date:** ChipFoundry MPW shuttle inquiry submitted (September 2026); December 2026 shuttle targeted. Architecture specification complete (ISA, RTL in development). Founder has deep technical background in spectral methods and cryptographic systems.

---

## 4. COMPANY AND TEAM

**Company:** Aetherion (Blanco, Texas) — a pre-revenue semiconductor startup developing verified cognition silicon. US-owned small business (<10 employees).

**Founder & Principal Investigator: Travis D Jones**
- Architect of the Aetherion QAI 12-axiom processor specification
- Deep expertise in spectral methods, number theory, and cryptographic systems, demonstrated through original research in Nyman-Beurling spectral analysis (Riemann Hypothesis computational program), exact special-function identities for Gram matrices, and post-quantum lattice techniques
- Experience spanning hardware architecture (ISA design, RTL development), cryptographic protocol design (BIP-369 CADUCEUS cross-chain state tunnel), and full-stack system implementation
- Based in Blanco, TX — leveraging the Texas semiconductor ecosystem (Samsung Taylor, TI, NXP Austin)

**Team plan (Phase I):** Founder (PI, full-time) + 1 FPGA/hardware engineer (contract) + 1 cryptographic advisor (part-time). Phase I budget ($305K) allocated: 50% personnel, 25% FPGA hardware and EDA tools, 15% MPW shuttle reservation and PDK access, 10% legal/IP and administration.

**Why we can execute:** The founder has already produced the complete architectural specification (ISA, 12 axioms, RTL modules, FPGA synthesis plan, physical design strategy) as documented in the Aetherion QAI hardware repository. This is not a concept — it is a specified, partially implemented processor. Phase I funding converts specification into validated FPGA hardware and tapeout-ready GDS.

**Commercialization commitment:** The founder is full-time on Aetherion QAI. The verifiable inference market has inbound regulatory tailwinds (EU AI Act enforcement, NIST AI Risk Management Framework) that create urgency independent of general AI hardware cycles.

---

## SUBMISSION CHECKLIST FOR LUX

- [ ] Create account at https://seedfund.nsf.gov/
- [ ] Go to Project Pitch: https://seedfund.nsf.gov/project-pitch/
- [ ] Copy each section above into the portal (4 sections)
- [ ] Fill in company details (EIN, address, etc.)
- [ ] Submit — NSF typically responds within 3 weeks
- [ ] If invited: register at SAM.gov, Research.gov, SBA.gov for full proposal
- [ ] Full proposal deadline: November 4, 2026

**Note:** Maximum 2 Project Pitches per company per year. This is pitch #1. Make it count.
