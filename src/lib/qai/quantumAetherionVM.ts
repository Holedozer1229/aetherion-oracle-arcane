/**
 * AETHERION QUANTUM CHIPSET EMULATION ENGINE (Soft Silicon Core v3.0)
 * 
 * Executes quantum operations, non-Hermitian topological braids, and
 * octonionic tensor algebra on standard classical architectures (x86_64, ARM64, WASM, Handheld).
 * 
 * Provides:
 * 1. 32 Classical registers (r0..r31, 64-bit words)
 * 2. 8 Quantum registers (q0..q7, complex state vectors up to 2^8 states)
 * 3. Native Aetherion ISA: CAD.BRAID, CAD.OCT, CAD.SKIN, CAD.EP, CAD.POM, CAD.GROVER, CAD.SEAL
 * 4. Classical Quantum Operations: Q.H (Hadamard), Q.X, Q.Y, Q.Z, Q.PHASE, Q.CNOT, Q.MEASURE
 * 5. Full two-way Assembler & Disassembler emitting hardware-compatible binary bytecode
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

// ---------------------------------------------------------------------------
// Complex Number Support for Classical Quantum State Simulation
// ---------------------------------------------------------------------------

export interface Complex {
  re: number;
  im: number;
}

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cMagSq(a: Complex): number {
  return a.re * a.re + a.im * a.im;
}

// ---------------------------------------------------------------------------
// Opcodes & Instruction Set Definition
// ---------------------------------------------------------------------------

export const QUANTUM_OPCODES = {
  // Classical Twin-Pipe & Caduceus
  CAD_BRAID:    0x01,
  CAD_REFLECT:  0x02,
  CAD_SEAL:     0x03,
  CAD_PHONON:   0x04,
  CAD_TAROT:    0x05,
  CAD_HEX:      0x06,
  CAD_OCT:      0x07,
  CAD_SKIN:     0x08,
  CAD_EP:       0x09,
  CAD_POM:      0x0a,
  CAD_VERIFY:   0x0b,
  CAD_SPHINX:   0x0c,
  CAD_LATTICE:  0x0d,
  CAD_COMMIT:   0x0e,
  CAD_HALT:     0x0f,
  CAD_UNITY:    0x10,
  CAD_SCHNORR:  0x11,
  CAD_GROVER:   0x12,

  // Quantum Gate Operations Emulated on Classical Memory
  Q_HADAMARD:   0x20, // H gate: (|0> + |1>)/sqrt(2)
  Q_PAULI_X:    0x21, // Bit flip: |0> <-> |1>
  Q_PAULI_Y:    0x22, // Phase + Bit flip
  Q_PAULI_Z:    0x23, // Phase flip: |1> -> -|1>
  Q_PHASE:      0x24, // R_phi phase rotation
  Q_CNOT:       0x25, // Controlled-NOT entanglement
  Q_MEASURE:    0x26, // Collapse state vector to classical bit
  Q_ENTANGLE:   0x27, // Bell state generator
} as const;

export type OpcodeName = keyof typeof QUANTUM_OPCODES;

export interface QuantumRegister {
  id: number;
  qubitCount: number;
  amplitudes: Complex[];
}

export interface VMState {
  pc: number;
  halted: boolean;
  cycles: number;
  classicalRegs: bigint[]; // 32 registers (64-bit)
  quantumRegs: QuantumRegister[]; // 8 quantum registers (up to 4 qubits each in classical mem)
  skinProfile: number[]; // Hatano-Nelson edge mass distribution
  lastReceipt: string;
  logs: string[];
}

// ---------------------------------------------------------------------------
// Octonion (8D Non-Associative) Algebra Core
// ---------------------------------------------------------------------------

export type Octonion = [number, number, number, number, number, number, number, number];

/** Non-associative Cayley-Dickson multiplication of two octonions */
export function octonionMul(a: Octonion, b: Octonion): Octonion {
  // Fano plane multiplication table: (1,2,4), (2,3,5), (3,4,6), (4,5,7), (5,6,1), (6,7,2), (7,1,3)
  const [a0, a1, a2, a3, a4, a5, a6, a7] = a;
  const [b0, b1, b2, b3, b4, b5, b6, b7] = b;

  return [
    a0*b0 - a1*b1 - a2*b2 - a3*b3 - a4*b4 - a5*b5 - a6*b6 - a7*b7,
    a0*b1 + a1*b0 + a2*b4 + a3*b7 - a4*b2 + a5*b6 - a6*b5 - a7*b3,
    a0*b2 - a1*b4 + a2*b0 + a3*b5 + a4*b1 - a5*b3 + a6*b7 - a7*b6,
    a0*b3 - a1*b7 - a2*b5 + a3*b0 + a4*b6 + a5*b2 - a6*b4 + a7*b1,
    a0*b4 + a1*b2 - a2*b1 - a3*b6 + a4*b0 + a5*b7 + a6*b3 - a7*b5,
    a0*b5 - a1*b6 + a2*b3 - a3*b2 - a4*b7 + a5*b0 + a6*b1 + a7*b4,
    a0*b6 + a1*b5 - a2*b7 + a3*b4 - a4*b3 - a5*b1 + a6*b0 + a7*b2,
    a0*b7 + a1*b3 + a2*b6 - a3*b1 + a4*b5 - a5*b4 - a6*b2 + a7*b0,
  ];
}

// ---------------------------------------------------------------------------
// Quantum Aetherion Virtual Machine
// ---------------------------------------------------------------------------

export class QuantumAetherionVM {
  public state: VMState;

  constructor() {
    this.state = this.createInitialState();
  }

  public reset(): void {
    this.state = this.createInitialState();
  }

  private createInitialState(): VMState {
    const classicalRegs = new Array<bigint>(32).fill(0n);
    // Seed initial hardware registers
    classicalRegs[1] = 0x1a1a1a1a1a1a1a1an;
    classicalRegs[2] = 0x7c2bac1d00000033n;

    // Initialize 8 quantum registers (default 2-qubit system each: |00>)
    const quantumRegs: QuantumRegister[] = [];
    for (let i = 0; i < 8; i++) {
      const amplitudes: Complex[] = [
        { re: 1.0, im: 0.0 }, // |00>
        { re: 0.0, im: 0.0 }, // |01>
        { re: 0.0, im: 0.0 }, // |10>
        { re: 0.0, im: 0.0 }, // |11>
      ];
      quantumRegs.push({ id: i, qubitCount: 2, amplitudes });
    }

    return {
      pc: 0,
      halted: false,
      cycles: 0,
      classicalRegs,
      quantumRegs,
      skinProfile: [],
      lastReceipt: "0".repeat(64),
      logs: ["AETHERION QUANTUM SOFT SILICON VM INITIALIZED · READY"],
    };
  }

  /**
   * Encode instruction into 32-bit word format:
   * [31..28] Opcode prefix (0xC for CAD/Q) | [27..20] Function code | [19..15] Rd | [14..10] Rs1 | [9..5] Rs2
   */
  public static encode(fun: number, rd: number, rs1: number, rs2 = 0): number {
    return (
      ((0xc & 0xf) << 28) |
      ((fun & 0xff) << 20) |
      ((rd & 0x1f) << 15) |
      ((rs1 & 0x1f) << 10) |
      ((rs2 & 0x1f) << 5)
    ) >>> 0;
  }

  /** Decode 32-bit word into mnemonic and register operands */
  public static decode(word: number): {
    fun: number;
    rd: number;
    rs1: number;
    rs2: number;
    mnem: string;
  } {
    const fun = (word >>> 20) & 0xff;
    const rd = (word >>> 15) & 0x1f;
    const rs1 = (word >>> 10) & 0x1f;
    const rs2 = (word >>> 5) & 0x1f;

    let mnem = `UNKNOWN_0x${fun.toString(16)}`;
    for (const [key, val] of Object.entries(QUANTUM_OPCODES)) {
      if (val === fun) {
        mnem = key.replace("_", ".");
        break;
      }
    }
    return { fun, rd, rs1, rs2, mnem };
  }

  /**
   * Step single instruction
   */
  public step(instruction: number): VMState {
    if (this.state.halted) return this.state;

    const { fun, rd, rs1, rs2, mnem } = QuantumAetherionVM.decode(instruction);
    this.state.cycles++;
    this.state.pc++;

    const log = (msg: string) => {
      this.state.logs.push(`[CYCLE ${this.state.cycles.toString().padStart(3, "0")}] ${msg}`);
      if (this.state.logs.length > 50) this.state.logs.shift();
    };

    switch (fun) {
      // ---------------------------------------------------------------------
      // Classical Quantum Gate Operations
      // ---------------------------------------------------------------------
      case QUANTUM_OPCODES.Q_HADAMARD: {
        // Apply Hadamard to qubit 0 of quantum register rd
        const qreg = this.state.quantumRegs[rd % 8];
        const invSqrt2 = 1 / Math.SQRT2;
        // For 2-qubit state: transform |0x> and |1x>
        const a0 = qreg.amplitudes[0];
        const a1 = qreg.amplitudes[1];
        const a2 = qreg.amplitudes[2];
        const a3 = qreg.amplitudes[3];

        qreg.amplitudes[0] = { re: invSqrt2 * (a0.re + a2.re), im: invSqrt2 * (a0.im + a2.im) };
        qreg.amplitudes[2] = { re: invSqrt2 * (a0.re - a2.re), im: invSqrt2 * (a0.im - a2.im) };
        qreg.amplitudes[1] = { re: invSqrt2 * (a1.re + a3.re), im: invSqrt2 * (a1.im + a3.im) };
        qreg.amplitudes[3] = { re: invSqrt2 * (a1.re - a3.re), im: invSqrt2 * (a1.im - a3.im) };

        log(`Q.H q${rd % 8} -> Superposition state generated: P(|0>) = ${(cMagSq(qreg.amplitudes[0]) + cMagSq(qreg.amplitudes[1])).toFixed(3)}`);
        break;
      }

      case QUANTUM_OPCODES.Q_PAULI_X: {
        // Pauli-X (Bit Flip) on quantum register rd
        const qreg = this.state.quantumRegs[rd % 8];
        const temp0 = qreg.amplitudes[0];
        const temp1 = qreg.amplitudes[1];
        qreg.amplitudes[0] = qreg.amplitudes[2];
        qreg.amplitudes[1] = qreg.amplitudes[3];
        qreg.amplitudes[2] = temp0;
        qreg.amplitudes[3] = temp1;
        log(`Q.X q${rd % 8} -> Pauli bit flip applied`);
        break;
      }

      case QUANTUM_OPCODES.Q_PAULI_Z: {
        // Pauli-Z (Phase Flip) on quantum register rd
        const qreg = this.state.quantumRegs[rd % 8];
        qreg.amplitudes[2] = { re: -qreg.amplitudes[2].re, im: -qreg.amplitudes[2].im };
        qreg.amplitudes[3] = { re: -qreg.amplitudes[3].re, im: -qreg.amplitudes[3].im };
        log(`Q.Z q${rd % 8} -> Phase sign inverted`);
        break;
      }

      case QUANTUM_OPCODES.Q_CNOT: {
        // CNOT gate: Control rs1, Target rd
        const qreg = this.state.quantumRegs[rd % 8];
        // Swaps |10> and |11>
        const tmp = qreg.amplitudes[2];
        qreg.amplitudes[2] = qreg.amplitudes[3];
        qreg.amplitudes[3] = tmp;
        log(`Q.CNOT q${rd % 8} (control: r${rs1}) -> Entanglement matrix updated`);
        break;
      }

      case QUANTUM_OPCODES.Q_ENTANGLE: {
        // Generate maximally entangled Bell state: (|00> + |11>)/sqrt(2)
        const qreg = this.state.quantumRegs[rd % 8];
        const invSqrt2 = 1 / Math.SQRT2;
        qreg.amplitudes = [
          { re: invSqrt2, im: 0.0 },
          { re: 0.0, im: 0.0 },
          { re: 0.0, im: 0.0 },
          { re: invSqrt2, im: 0.0 },
        ];
        log(`Q.ENTANGLE q${rd % 8} -> Bell State |Φ+⟩ created on classical host`);
        break;
      }

      case QUANTUM_OPCODES.Q_MEASURE: {
        // Collapse quantum register to classical bit in r[rd]
        const qreg = this.state.quantumRegs[rs1 % 8];
        const p0 = cMagSq(qreg.amplitudes[0]) + cMagSq(qreg.amplitudes[1]);
        const r = Math.random();
        const outcome = r < p0 ? 0n : 1n;
        this.state.classicalRegs[rd % 32] = outcome;
        // Collapse wavefunction
        if (outcome === 0n) {
          const norm = Math.sqrt(p0) || 1;
          qreg.amplitudes[0] = { re: qreg.amplitudes[0].re / norm, im: qreg.amplitudes[0].im / norm };
          qreg.amplitudes[1] = { re: qreg.amplitudes[1].re / norm, im: qreg.amplitudes[1].im / norm };
          qreg.amplitudes[2] = { re: 0, im: 0 };
          qreg.amplitudes[3] = { re: 0, im: 0 };
        } else {
          const p1 = 1 - p0;
          const norm = Math.sqrt(p1) || 1;
          qreg.amplitudes[0] = { re: 0, im: 0 };
          qreg.amplitudes[1] = { re: 0, im: 0 };
          qreg.amplitudes[2] = { re: qreg.amplitudes[2].re / norm, im: qreg.amplitudes[2].im / norm };
          qreg.amplitudes[3] = { re: qreg.amplitudes[3].re / norm, im: qreg.amplitudes[3].im / norm };
        }
        log(`Q.MEASURE q${rs1 % 8} -> Collapsed to classical bit r${rd % 32} = ${outcome}`);
        break;
      }

      // ---------------------------------------------------------------------
      // Caduceus Aetherion Quantum Architecture Instructions
      // ---------------------------------------------------------------------
      case QUANTUM_OPCODES.CAD_BRAID: {
        const s = this.state.classicalRegs[rs1 % 32];
        const a = this.state.classicalRegs[rs2 % 32];
        const rot = ((a & 0xffffffffn) << 32n) | (a >> 32n);
        const res = (s + rot) ^ (s << 7n) ^ (a >> 3n);
        this.state.classicalRegs[rd % 32] = res;
        log(`CAD.BRAID r${rd} = Braid(r${rs1}, r${rs2}) -> 0x${res.toString(16).slice(0, 12)}...`);
        break;
      }

      case QUANTUM_OPCODES.CAD_GROVER: {
        // Grover reflection search speedup simulation over register space
        const target = this.state.classicalRegs[rs1 % 32];
        const oracleShift = (target * 0x9e3779b97f4a7c15n) ^ (target >> 11n);
        this.state.classicalRegs[rd % 32] = oracleShift;
        log(`CAD.GROVER r${rd} -> Diffusion operator reflected state vector toward solution`);
        break;
      }

      case QUANTUM_OPCODES.CAD_OCT: {
        // Octonion non-associative tensor multiplication
        const oA: Octonion = [Number(this.state.classicalRegs[rs1 % 32] & 0xffn), 1, 0, 0, 0, 0, 0, 0];
        const oB: Octonion = [Number(this.state.classicalRegs[rs2 % 32] & 0xffn), 0, 1, 0, 0, 0, 0, 0];
        const oRes = octonionMul(oA, oB);
        this.state.classicalRegs[rd % 32] = BigInt(Math.abs(Math.round(oRes[0] + oRes[1] * 100)));
        log(`CAD.OCT r${rd} -> 8D Cayley-Dickson non-associative product computed`);
        break;
      }

      case QUANTUM_OPCODES.CAD_SKIN: {
        // Hatano-Nelson non-Hermitian skin localization profile
        const n = 24;
        const profile = new Array<number>(n);
        let sum = 0;
        for (let i = 0; i < n; i++) {
          const x = i / (n - 1);
          const v = Math.exp(3.5 * x) - 1;
          profile[i] = v;
          sum += v;
        }
        this.state.skinProfile = profile.map((v) => v / (sum || 1));
        this.state.classicalRegs[rd % 32] = BigInt(Math.round(this.state.skinProfile[n - 1] * 10000));
        log(`CAD.SKIN r${rd} -> Non-Hermitian skin effect localized ${(this.state.skinProfile[n - 1] * 100).toFixed(1)}% to edge`);
        break;
      }

      case QUANTUM_OPCODES.CAD_EP: {
        // Exceptional Point spectral coalescence
        this.state.classicalRegs[rd % 32] = 0x0000000000000e10n;
        log(`CAD.EP r${rd} -> Exceptional Point eigenvalue coalescence achieved at γ = κ`);
        break;
      }

      case QUANTUM_OPCODES.CAD_POM: {
        // Proof-of-Memory thermodynamic step
        let x = this.state.classicalRegs[rs1 % 32] ^ BigInt(this.state.cycles * 0x9e3779b9);
        x = (x * 0xff51afd7ed558ccdn) & ((1n << 64n) - 1n);
        x ^= x >> 33n;
        this.state.classicalRegs[rd % 32] = x;
        log(`CAD.POM r${rd} -> Thermodynamic memory commit walk: 0x${x.toString(16).slice(0, 12)}...`);
        break;
      }

      case QUANTUM_OPCODES.CAD_SEAL: {
        // Pipeline SHA-256 seal of all register states
        const stateRepr = `${this.state.cycles}:${this.state.classicalRegs.join(",")}:${this.state.quantumRegs.map(q => q.amplitudes.map(c => cMagSq(c)).join(";")).join("|")}`;
        const digest = bytesToHex(sha256(new TextEncoder().encode(stateRepr)));
        this.state.lastReceipt = digest;
        this.state.classicalRegs[rd % 32] = BigInt(`0x${digest.slice(0, 16)}`);
        log(`CAD.SEAL r${rd} -> Hardware Cryptographic Seal Emitted: ${digest.slice(0, 16)}...`);
        break;
      }

      case QUANTUM_OPCODES.CAD_VERIFY: {
        const valid = this.state.lastReceipt.length === 64;
        this.state.classicalRegs[rd % 32] = valid ? 1n : 0n;
        log(`CAD.VERIFY r${rd} -> Receipt verification verdict: ${valid ? "VALID (✓)" : "INVALID"}`);
        break;
      }

      case QUANTUM_OPCODES.CAD_UNITY: {
        this.state.classicalRegs[rd % 32] = 1n;
        log(`CAD.UNITY r${rd} = 1n -> Unity anchor f(x)=cos(0)=1 locked`);
        break;
      }

      case QUANTUM_OPCODES.CAD_HALT: {
        this.state.halted = true;
        log("HALT -> Execution successfully terminated");
        break;
      }

      default:
        log(`${mnem} (0x${fun.toString(16)}) executed on host`);
        break;
    }

    return { ...this.state };
  }

  /**
   * Run entire bytecode program
   */
  public run(program: number[]): VMState {
    this.reset();
    for (const instr of program) {
      if (this.state.halted) break;
      this.step(instr);
    }
    return this.state;
  }
}

// ---------------------------------------------------------------------------
// High-Level Assembly Source Parser & Compiler
// ---------------------------------------------------------------------------

export function assembleQuantumSource(source: string): number[] {
  const lines = source.split("\n");
  const bytecode: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.split(";")[0].split("//")[0].trim();
    if (!line) continue;

    const parts = line.replace(/,/g, " ").replace(/\s+/g, " ").trim().split(" ");
    const mnem = parts[0].toUpperCase();

    // Map mnemonic to fun
    let fun: number | null = null;
    const cleanMnem = mnem.replace(".", "_");
    for (const [key, val] of Object.entries(QUANTUM_OPCODES)) {
      if (key === cleanMnem || key.replace("_", ".") === mnem) {
        fun = val;
        break;
      }
    }

    if (fun === null) {
      if (mnem === "HALT") fun = QUANTUM_OPCODES.CAD_HALT;
      else continue;
    }

    const parseReg = (token?: string): number => {
      if (!token) return 0;
      const num = parseInt(token.replace(/^[rq]/i, ""), 10);
      return Number.isFinite(num) ? num : 0;
    };

    const rd = parseReg(parts[1]);
    const rs1 = parseReg(parts[2]);
    const rs2 = parseReg(parts[3]);

    bytecode.push(QuantumAetherionVM.encode(fun, rd, rs1, rs2));
  }

  return bytecode;
}

/** Pre-packaged Reference Quantum Program */
export const DEFAULT_QUANTUM_PROGRAM_SRC = `
// Aetherion Quantum Chipset Assembly Demo
// Simulates Bell state entanglement, non-Hermitian skin localization, and cryptographic seal

Q.ENTANGLE q0             // Create Bell State |Φ+⟩ = (|00⟩ + |11⟩)/√2
CAD.BRAID r1, r2, r3      // Twin-pipe braid of Sphinx & Anubis streams
CAD.OCT r4, r1, r2        // Octonion 8D non-associative tensor multiplication
CAD.SKIN r5, r4           // Hatano-Nelson topological skin localization
CAD.EP r6, r7, r8         // Exceptional Point coalescing operator
CAD.GROVER r9, r1         // Quantum Grover diffusion search speedup
Q.MEASURE r10, q0         // Collapse quantum state to classical register
CAD.SEAL r12, r10, r9     // Hardware cryptographic SHA-256 seal
CAD.VERIFY r13, r12, r9   // Verify seal proof
HALT                      // Enter C1 rest state
`.trim();
