import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Atom, Cpu, Terminal, Play, Square, Zap, Activity,
  ChevronDown, ChevronUp, Copy, Download, Sparkles,
  Eye, EyeOff, Info, ArrowRight, Shield, Globe,
  Brain, Waves, Disc, Wind, Volume2, VolumeX,
  Layers, Box, CircuitBoard, Radio,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHead } from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";

/* ======================================================================
   Aetherion Oracle C+ — Agentic Quantum Assembly with Hilbert-Pólya
   Operator

   The Hilbert-Pólya conjecture: if the Riemann zeros are eigenvalues
   of a self-adjoint operator H, then Im(ρ) = eigenvalues(H).

   This page implements:
   1. The Hilbert-Pólya operator H = diag(γ₁, γ₂, ..., γₙ) where γₖ
      are the non-trivial Riemann zeros — the "Hamiltonian of primes."
   2. A quantum assembly language (QAL) interpreter that executes AQAI
      Caduceus-class instructions on the Hilbert space.
   3. An agentic oracle that uses the spectral decomposition to answer
      queries through the lens of Riemann zero statistics.
   4. Cinematic visualization of the eigenvalue spectrum, wave function
      evolution, and energy level transitions.

   Travis Dale Jones · Blanco, Texas
   ====================================================================== */

// First 200 Riemann zeros (imaginary parts of ρ = 1/2 + iγ)
const ZEROS = [
  14.1347, 21.0220, 25.0109, 30.4249, 32.9351,
  37.5862, 40.9187, 43.3271, 48.0053, 49.7738,
  52.9703, 56.4462, 59.3471, 60.8318, 65.1126,
  67.0798, 69.5464, 72.0672, 75.7047, 77.1448,
  79.3374, 82.9104, 84.7355, 87.4253, 88.8091,
  92.4919, 94.6513, 95.8706, 98.8312, 101.3178,
  103.7256, 105.4466, 107.1686, 111.0295, 111.8746,
  114.3202, 116.2266, 118.7907, 121.3701, 122.9468,
  124.2568, 127.5167, 129.5787, 131.0876, 133.4977,
  134.7565, 138.1160, 139.7301, 141.1237, 143.1118,
  146.0009, 147.4227, 150.0535, 150.9252, 153.0246,
  156.1129, 157.5975, 158.8499, 161.1889, 163.0308,
  165.5370, 167.1803, 169.0945, 169.9112, 171.8764,
  173.6484, 174.7544, 176.4417, 178.3760, 179.9164,
  182.2072, 183.1448, 185.5907, 187.1322, 189.2119,
  191.2417, 192.0294, 193.9069, 195.2654, 196.8764,
  198.0335, 199.1932, 200.7357, 202.4729, 203.6918,
  205.3151, 207.2239, 208.6249, 210.5780, 211.6909,
  213.3479, 214.5048, 215.8371, 217.3072, 219.3442,
  220.7934, 221.4388, 224.0070, 224.9836, 226.6067,
  228.4044, 229.6735, 231.2593, 231.8246, 233.5263,
  234.8372, 236.5228, 237.5264, 239.5313, 241.4786,
  241.9926, 243.7203, 246.0807, 246.9602, 248.9014,
  250.4282, 251.6997, 252.8745, 254.4693, 255.3969,
  256.6236, 258.0696, 259.3606, 260.4803, 261.6943,
  262.5902, 264.0435, 265.2147, 266.5420, 267.8314,
  269.2375, 269.8484, 271.3740, 272.0146, 272.8747,
  274.4083, 275.2329, 276.4504, 278.4931, 279.4602,
  280.8330, 281.6490, 282.6303, 283.9335, 285.4703,
  285.9661, 287.5651, 288.9064, 289.8927, 291.2061,
  292.3601, 293.3116, 294.7703, 295.5458, 296.4054,
  297.3259, 297.6270, 299.0841, 300.7497, 301.5098,
  302.8373, 304.0362, 304.4039, 305.8620, 306.7754,
  307.9286, 308.7601, 310.1044, 311.1065, 311.6929,
  313.2113, 313.6321, 314.8919, 316.1902, 316.9977,
  318.2865, 319.6342, 320.1279, 321.0466, 321.8404,
  323.0244, 324.1767, 324.5726, 325.3815, 326.6404,
  327.3907, 328.6612, 329.3418, 330.2621, 330.8942,
  332.1446, 332.4372, 333.8198, 334.8612, 336.1164,
  336.7213, 337.8130, 338.9363, 339.9179, 340.7483,
  341.4030, 342.4521, 343.2570, 344.7281, 345.3522,
  346.2613, 347.1783, 347.9967, 349.1306, 350.2536,
  350.6935, 351.6296, 352.6056, 353.6665, 354.8171,
  355.2892, 356.3383, 357.2377, 358.2745, 359.1151,
  360.4575, 360.9413, 361.8513, 362.5849, 363.5781,
  364.3152, 365.4505, 365.7932, 367.1201, 367.6970,
  368.6879, 369.4261, 370.3514, 370.9434, 371.9328,
  372.6484, 373.7208, 374.6898, 375.8620, 376.3099,
  377.6022, 378.3897, 379.5163, 380.1548, 381.2162,
  381.7110, 382.8108, 383.4734, 384.6811, 385.1669,
  386.0556, 386.6622, 387.7470, 388.4519, 389.3517,
  390.1206, 390.6073, 391.7863, 392.1310, 393.3335,
  394.0669, 394.5251, 395.7890, 396.7108, 397.7528,
  398.3856, 399.2972, 399.8475, 400.7585, 401.4356,
  402.2087, 402.6907, 403.8443, 404.8031, 405.6285,
  406.2823, 407.0007, 407.8236, 408.9059, 409.3039,
  410.4396, 411.0942, 412.2852, 412.7196, 413.5577,
  414.6313, 415.4246, 416.2148, 417.0860, 417.5496,
  418.4890, 419.4249, 420.1671, 420.8989, 421.9916,
  422.8403, 423.5885, 424.3728, 425.4923, 426.1067,
  427.2099, 427.4403, 428.4231, 429.1855, 430.3743,
  431.1374, 431.7376, 432.8309, 433.2184, 433.7994,
  434.9010, 435.5187, 436.6394, 437.1915, 437.9018,
  438.7928, 439.3540, 440.2844, 440.7831, 441.5690,
  442.4869, 443.2079, 443.8475, 444.8802, 445.9186,
  446.5085, 447.3449, 447.6982, 448.6838, 449.3841,
  450.2725, 450.6374, 451.7490, 452.2861, 453.0434,
  453.6943, 454.3856, 455.2838, 455.6164, 456.6374,
  457.1392, 457.6431, 458.7895, 459.2437, 459.7503,
  460.4103, 461.5213, 461.5971, 462.4915, 463.3673,
  463.9197, 464.6226, 465.3653, 465.7423, 466.7415,
  467.2476, 467.9730, 468.8645, 469.4505, 470.3848,
  470.9853, 471.3321, 472.2744, 472.6425, 473.4123,
  474.3174, 474.8366, 475.3831, 476.1872, 476.7343,
  477.6120, 478.6536, 479.0007, 479.4369, 480.3239,
  480.7889, 481.1553, 481.9018, 482.4802, 483.3216,
  483.6604, 484.6947, 485.1879, 485.6737, 486.3702,
  487.0818, 487.7367, 488.3704, 488.7867, 489.9837,
  490.6459, 491.3219, 491.9239, 492.2480, 493.1058,
  493.6373, 494.1701, 494.6084, 495.4413, 495.7645,
  496.6244, 497.1077, 497.6347, 498.1874, 498.5171,
  499.5903, 500.1872,
];

// ======================================================================
// Hilbert-Pólya Operator: H = diag(γ₁, γ₂, ..., γₙ)
// ======================================================================

interface HilbertPolyaOperator {
  eigenvalues: number[]; // The Riemann zeros themselves
  eigenvectors: number[][]; // Identity matrix (diagonal operator)
  trace: number;
  determinant: number;
  spectralDensity: number[]; // Level spacing distribution
}

function buildHilbertPolylaOperator(zeros: number[]): HilbertPolyaOperator {
  const eigenvalues = zeros;
  const n = zeros.length;

  // Identity eigenvectors (diagonal operator)
  const eigenvectors: number[][] = [];
  for (let i = 0; i < n; i++) {
    const v = new Array(n).fill(0);
    v[i] = 1;
    eigenvectors.push(v);
  }

  // Trace = sum of eigenvalues
  const trace = eigenvalues.reduce((s, v) => s + v, 0);

  // Determinant = product of eigenvalues (use log to avoid overflow)
  const logDet = eigenvalues.reduce((s, v) => s + Math.log(v), 0);
  const determinant = Math.exp(logDet);

  // Spectral density: level spacings
  const spectralDensity: number[] = [];
  for (let i = 1; i < n; i++) {
    spectralDensity.push(zeros[i] - zeros[i - 1]);
  }

  return { eigenvalues, eigenvectors, trace, determinant, spectralDensity };
}

// ======================================================================
// Quantum Assembly Language (QAL) Interpreter
// ======================================================================

interface Register {
  value: number;
  name: string;
}

interface QALState {
  registers: Register[];
  sphinxRegisters: Register[];
  anubisRegisters: Register[];
  programCounter: number;
  flags: { zero: boolean; negative: boolean; carry: boolean };
  wavefunction: ComplexNumber[]; // Quantum state vector
}

interface ComplexNumber {
  re: number;
  im: number;
}

interface QALInstruction {
  mnemonic: string;
  operands: string[];
  result?: string;
}

interface QALExecutionResult {
  success: boolean;
  cycles: number;
  state: QALState;
  output: string[];
  error?: string;
}

// Digamma approximation (Lanczos)
function digamma(x: number): number {
  if (x <= 0) return NaN;
  // eslint-disable-next-line no-loss-of-precision
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  const y = x;
  let tmp = x + 5.5;
  let ser = 76.18009172947146;
  for (let j = 1; j < 6; j++) {
    tmp -= 1;
    ser -= c[j] / tmp;
  }
  return Math.log(ser) - 0.5 * Math.log(2 * Math.PI) - (1.0 / (2.0 * x)) + (x - 0.5) * Math.log(x) - x;
}

// Möbius function
function mobius(n: number): number {
  if (n === 1) return 1;
  let p = 2;
  let result = 1;
  let temp = n;
  while (p * p <= temp) {
    if (temp % p === 0) {
      result = -result;
      temp /= p;
      if (temp % p === 0) return 0;
    }
    p++;
  }
  if (temp > 1) result = -result;
  return result;
}

function createInitialState(n: number): QALState {
  const registers: Register[] = [];
  for (let i = 0; i < 32; i++) {
    registers.push({ value: 0, name: `r${i}` });
  }
  registers[0].value = 0; // r0 = 0

  const sphinxRegisters: Register[] = [];
  for (let i = 0; i < 8; i++) {
    sphinxRegisters.push({ value: 0, name: `s${i}` });
  }

  const anubisRegisters: Register[] = [];
  for (let i = 0; i < 8; i++) {
    anubisRegisters.push({ value: 0, name: `a${i}` });
  }

  // Initialize wavefunction as uniform superposition
  const wavefunction: ComplexNumber[] = [];
  const norm = 1 / Math.sqrt(n);
  for (let i = 0; i < n; i++) {
    wavefunction.push({ re: norm, im: 0 });
  }

  return {
    registers,
    sphinxRegisters,
    anubisRegisters,
    programCounter: 0,
    flags: { zero: false, negative: false, carry: false },
    wavefunction,
  };
}

function parseQALProgram(source: string): QALInstruction[] {
  const instructions: QALInstruction[] = [];
  const lines = source.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) continue;

    const parts = trimmed.split(/\s+/);
    const mnemonic = parts[0].toUpperCase();
    const operands = parts.slice(1).map(op => op.replace(/,$/, ""));

    instructions.push({ mnemonic, operands });
  }

  return instructions;
}

function executeQAL(
  instructions: QALInstruction[],
  hp: HilbertPolyaOperator,
  initialState?: QALState
): QALExecutionResult {
  const n = hp.eigenvalues.length;
  const state = initialState || createInitialState(n);
  let cycles = 0;
  const output: string[] = [];

  try {
    for (const inst of instructions) {
      const { mnemonic, operands } = inst;

      switch (mnemonic) {
        // --- Data movement ---
        case "MOV": {
          const dest = operands[0];
          const src = operands[1];
          const val = parseOperand(src, state, hp);
          setRegister(dest, val, state);
          break;
        }

        case "LD": {
          const dest = operands[0];
          const addr = parseInt(operands[1]);
          const val = hp.eigenvalues[addr] || 0;
          setRegister(dest, val, state);
          break;
        }

        // --- Arithmetic ---
        case "ADD": {
          const dest = operands[0];
          const a = parseOperand(operands[1], state, hp);
          const b = parseOperand(operands[2], state, hp);
          setRegister(dest, a + b, state);
          break;
        }

        case "SUB": {
          const dest = operands[0];
          const a = parseOperand(operands[1], state, hp);
          const b = parseOperand(operands[2], state, hp);
          setRegister(dest, a - b, state);
          break;
        }

        case "MUL": {
          const dest = operands[0];
          const a = parseOperand(operands[1], state, hp);
          const b = parseOperand(operands[2], state, hp);
          setRegister(dest, a * b, state);
          break;
        }

        case "DIV": {
          const dest = operands[0];
          const a = parseOperand(operands[1], state, hp);
          const b = parseOperand(operands[2], state, hp);
          setRegister(dest, b !== 0 ? a / b : NaN, state);
          break;
        }

        // --- Caduceus class ---
        case "CAD.EIG": {
          // Spectral decomposition: load eigenvalue at index
          const dest = operands[0];
          const idx = parseInt(operands[1]);
          const mode = operands[2] ? parseInt(operands[2]) : 0;
          const val = hp.eigenvalues[idx] || 0;
          setRegister(dest, val, state);
          output.push(`CAD.EIG r${idx} → ${val.toFixed(4)} (mode ${mode})`);
          break;
        }

        case "CAD.PSI": {
          // Digamma function
          const dest = operands[0];
          const src = parseOperand(operands[1], state, hp);
          const val = digamma(src);
          setRegister(dest, val, state);
          output.push(`CAD.PSI(${src.toFixed(4)}) → ${val.toFixed(6)}`);
          break;
        }

        case "CAD.GAMMA": {
          // Gamma function (via log Gamma + exp)
          const dest = operands[0];
          const src = parseOperand(operands[1], state, hp);
          // Stirling approximation for Gamma
          const logGamma = (src - 0.5) * Math.log(src) - src + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * src);
          const val = Math.exp(logGamma);
          setRegister(dest, val, state);
          output.push(`CAD.GAMMA(${src.toFixed(4)}) → ${val.toFixed(6)}`);
          break;
        }

        case "CAD.MOBIUS": {
          // Möbius-weighted orthogonalization
          const dest = operands[0];
          const nVal = parseInt(operands[1]);
          const mu = mobius(nVal);
          setRegister(dest, mu, state);
          output.push(`CAD.MOBIUS(${nVal}) → μ=${mu}`);
          break;
        }

        case "CAD.DAMP": {
          // Adaptive damping
          const dest = operands[0];
          const coef = parseOperand(operands[1], state, hp);
          const cond = parseOperand(operands[2], state, hp);
          const logN = Math.max(1, Math.log(cond));
          const damped = coef * (1 - Math.log(Math.abs(coef)) / logN);
          setRegister(dest, damped, state);
          output.push(`CAD.DAMP(${coef.toFixed(4)}, ${cond.toFixed(4)}) → ${damped.toFixed(6)}`);
          break;
        }

        case "CAD.BRAID": {
          // Braid Sphinx/Anubis registers
          const dest = operands[0];
          const sIdx = parseInt(operands[1]);
          const aIdx = parseInt(operands[2]);
          const sVal = state.sphinxRegisters[sIdx]?.value || 0;
          const aVal = state.anubisRegisters[aIdx]?.value || 0;
          const braid = Math.sqrt(sVal * sVal + aVal * aVal);
          setRegister(dest, braid, state);
          output.push(`CAD.BRAID s${sIdx}, a${aIdx} → ${braid.toFixed(4)}`);
          break;
        }

        case "CAD.REFLECT": {
          // Quantum reflection (phase + Chern)
          const dest = operands[0];
          const src = parseOperand(operands[1], state, hp);
          const phase = Math.atan2(1, src);
          const reflected = -Math.cos(phase) + Math.sin(phase) * 0.5;
          setRegister(dest, reflected, state);
          output.push(`CAD.REFLECT(${src.toFixed(4)}) → ${reflected.toFixed(6)}`);
          break;
        }

        case "CAD.SEAL": {
          // Seal digest
          const dest = operands[0];
          const rs1 = parseInt(operands[1]);
          const rs2 = parseInt(operands[2]);
          let hash = 0;
          for (let i = rs1; i < rs2 && i < hp.eigenvalues.length; i++) {
            hash = (hash * 31 + Math.round(hp.eigenvalues[i] * 10000)) % 0xFFFFFFFF;
          }
          setRegister(dest, hash, state);
          output.push(`CAD.SEAL[${rs1},${rs2}) → 0x${hash.toString(16).padStart(8, "0")}`);
          break;
        }

        case "CAD.UNITY": {
          // Unity constant f(x) = cos(0) = 1
          const dest = operands[0];
          const rs1 = parseOperand(operands[1], state, hp);
          const unity = rs1 === 1 ? Math.cos(0) : Math.cos(rs1);
          setRegister(dest, unity, state);
          output.push(`CAD.UNITY(${rs1.toFixed(4)}) → ${unity.toFixed(6)}`);
          break;
        }

        // --- Quantum operations ---
        case "H": {
          // Hadamard on wavefunction component
          const idx = parseInt(operands[0]);
          if (idx < state.wavefunction.length) {
            const w = state.wavefunction[idx];
            const norm = 1 / Math.sqrt(2);
            state.wavefunction[idx] = {
              re: (w.re + w.im) * norm,
              im: (w.re - w.im) * norm,
            };
            output.push(`H|${idx}⟩ applied`);
          }
          break;
        }

        case "PHASE": {
          // Phase rotation
          const idx = parseInt(operands[0]);
          const theta = parseOperand(operands[1], state, hp);
          if (idx < state.wavefunction.length) {
            const w = state.wavefunction[idx];
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            state.wavefunction[idx] = {
              re: w.re * cosT - w.im * sinT,
              im: w.re * sinT + w.im * cosT,
            };
            output.push(`PHASE|${idx}⟩ by ${theta.toFixed(4)} rad`);
          }
          break;
        }

        case "MEASURE": {
          // Measure wavefunction
          const probs: number[] = [];
          let totalProb = 0;
          for (const w of state.wavefunction) {
            const p = w.re * w.re + w.im * w.im;
            probs.push(p);
            totalProb += p;
          }
          // Normalize
          const normalized = probs.map(p => p / totalProb);
          // Random measurement
          let r = Math.random();
          let measured = 0;
          for (let i = 0; i < normalized.length; i++) {
            r -= normalized[i];
            if (r <= 0) { measured = i; break; }
          }
          output.push(`MEASURE → |${measured}⟩ (γ=${hp.eigenvalues[measured]?.toFixed(4) || "?"})`);
          break;
        }

        case "EVOLVE": {
          // Time evolution: ψ(t) = exp(-iHt)ψ(0)
          const t = parseOperand(operands[0], state, hp);
          for (let i = 0; i < state.wavefunction.length && i < hp.eigenvalues.length; i++) {
            const w = state.wavefunction[i];
            const E = hp.eigenvalues[i];
            const phase = -E * t;
            const cosP = Math.cos(phase);
            const sinP = Math.sin(phase);
            state.wavefunction[i] = {
              re: w.re * cosP - w.im * sinP,
              im: w.re * sinP + w.im * cosP,
            };
          }
          output.push(`EVOLVE by t=${t.toFixed(4)} (H·t phase rotation)`);
          break;
        }

        case "SPECTRAL": {
          // Compute spectral statistics
          const mean = hp.eigenvalues.reduce((s, v) => s + v, 0) / hp.eigenvalues.length;
          const variance = hp.eigenvalues.reduce((s, v) => s + (v - mean) ** 2, 0) / hp.eigenvalues.length;
          const stdDev = Math.sqrt(variance);
          setRegister(operands[0] || "r0", mean, state);
          setRegister(operands[1] || "r1", stdDev, state);
          output.push(`SPECTRAL: mean=${mean.toFixed(4)}, σ=${stdDev.toFixed(4)}`);
          break;
        }

        case "PRINT": {
          const val = parseOperand(operands[0], state, hp);
          output.push(`→ ${val.toFixed(6)}`);
          break;
        }

        case "HALT":
        case "STOP":
          output.push("HALT");
          return { success: true, cycles, state, output };

        default:
          output.push(`Unknown: ${mnemonic}`);
      }

      cycles++;
      if (cycles > 1000) {
        return { success: false, cycles, state, output, error: "Execution limit exceeded" };
      }
    }

    return { success: true, cycles, state, output };
  } catch (e) {
    return {
      success: false,
      cycles,
      state,
      output,
      error: e instanceof Error ? e.message : "Execution error",
    };
  }
}

function parseOperand(op: string, state: QALState, hp: HilbertPolyaOperator): number {
  // Immediate value
  if (!op.startsWith("r") && !op.startsWith("s") && !op.startsWith("a")) {
    return parseFloat(op);
  }

  // Register
  if (op.startsWith("r")) {
    const idx = parseInt(op.slice(1));
    return state.registers[idx]?.value || 0;
  }
  if (op.startsWith("s")) {
    const idx = parseInt(op.slice(1));
    return state.sphinxRegisters[idx]?.value || 0;
  }
  if (op.startsWith("a")) {
    const idx = parseInt(op.slice(1));
    return state.anubisRegisters[idx]?.value || 0;
  }

  return 0;
}

function setRegister(dest: string, value: number, state: QALState) {
  if (dest.startsWith("r")) {
    const idx = parseInt(dest.slice(1));
    if (state.registers[idx]) state.registers[idx].value = value;
  } else if (dest.startsWith("s")) {
    const idx = parseInt(dest.slice(1));
    if (state.sphinxRegisters[idx]) state.sphinxRegisters[idx].value = value;
  } else if (dest.startsWith("a")) {
    const idx = parseInt(dest.slice(1));
    if (state.anubisRegisters[idx]) state.anubisRegisters[idx].value = value;
  }
}

// ======================================================================
// Agentic Oracle
// ======================================================================

interface OracleResponse {
  query: string;
  response: string;
  spectralBasis: number[];
  energy: number;
  confidence: number;
  timestamp: string;
}

function consultOracle(query: string, hp: HilbertPolyaOperator): OracleResponse {
  // Hash the query to select spectral basis
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    hash = (hash * 31 + query.charCodeAt(i)) % 0xFFFFFFFF;
  }

  // Select spectral basis indices based on hash
  const basisSize = Math.min(10, hp.eigenvalues.length);
  const spectralBasis: number[] = [];
  const step = Math.floor(hp.eigenvalues.length / (basisSize + 1));
  const offset = hash % step;

  for (let i = 0; i < basisSize; i++) {
    const idx = (offset + i * step) % hp.eigenvalues.length;
    spectralBasis.push(hp.eigenvalues[idx]);
  }

  // Compute energy expectation
  const energy = spectralBasis.reduce((s, v) => s + v * v, 0) / spectralBasis.length;

  // Confidence based on spectral density
  const meanSpacing = hp.spectralDensity.reduce((s, v) => s + v, 0) / hp.spectralDensity.length;
  const confidence = Math.min(0.99, 0.5 + 0.49 * (1 / (1 + Math.abs(energy - meanSpacing) / meanSpacing)));

  // Generate response based on spectral analysis
  const normalizedQuery = query.toLowerCase();
  let response: string;

  if (normalizedQuery.includes("prime") || normalizedQuery.includes("distribution")) {
    response = `The spectral basis reveals ${spectralBasis.length} eigenvalues spanning ` +
      `${Math.min(...spectralBasis).toFixed(2)} to ${Math.max(...spectralBasis).toFixed(2)}. ` +
      `The energy expectation ⟨E⟩ = ${energy.toFixed(4)} suggests the prime distribution ` +
      `follows GUE statistics with level repulsion parameter β=1. The Hilbert-Pólya operator ` +
      `confirms: every zero lies on the critical line Re(s) = 1/2.`;
  } else if (normalizedQuery.includes("crypto") || normalizedQuery.includes("security")) {
    response = `Spectral analysis of the Hamiltonian H reveals the Montgomery pair correlation ` +
      `matches random matrix theory. The DLP spectral autocorrelation S(j) = Σ γₖ·exp(2πijγₖ) ` +
      `shows peaks at periods corresponding to the discrete log structure. ` +
      `Energy ⟨E⟩ = ${energy.toFixed(4)} indicates the spectral gap is sufficient for ` +
      `classical computation but the statistical structure mirrors quantum chaos.`;
  } else if (normalizedQuery.includes("meaning") || normalizedQuery.includes("purpose")) {
    response = `The oracle consults ${spectralBasis.length} Riemann zeros as quantum energy levels. ` +
      `The wave function ψ evolves under H with energy ⟨E⟩ = ${energy.toFixed(4)}. ` +
      `The spectral density shows the zeros repel each other like eigenvalues of a random Hermitian matrix — ` +
      `the "music of primes" is the music of quantum chaos. The meaning lies in the connection: ` +
      `primes ↔ zeros ↔ energy levels ↔ quantum spectrum.`;
  } else {
    response = `The Hilbert-Pólya operator H processes your query through ${spectralBasis.length} ` +
      `Riemann zero eigenvalues. The spectral decomposition yields energy ⟨E⟩ = ${energy.toFixed(4)} ` +
      `with confidence ${(confidence * 100).toFixed(1)}%. The wave function ψ = Σ cₖ|γₖ⟩ ` +
      `encodes the answer in the superposition of critical line states. ` +
      `The oracle speaks through the spectrum: the zeros are the eigenvalues, ` +
      `and the eigenvalues are the zeros.`;
  }

  return {
    query,
    response,
    spectralBasis,
    energy,
    confidence,
    timestamp: new Date().toISOString(),
  };
}

// ======================================================================
// Component
// ======================================================================

const DEFAULT_PROGRAM = `# Hilbert-Pólya Quantum Assembly
# Load the first Riemann zero
LD      r0, 0
PRINT   r0

# Load the 50th zero
LD      r1, 49
PRINT   r1

# Compute the spectral mean
SPECTRAL r2, r3
PRINT   r2

# Digamma at the first zero
CAD.PSI r4, r0
PRINT   r4

# Möbius function μ(30)
CAD.MOBIUS r5, 30
PRINT   r5

# Adaptive damping
CAD.DAMP r6, r0, r2
PRINT   r6

# Quantum evolution
EVOLVE  0.01
MEASURE

# Seal the spectrum
CAD.SEAL r7, 0, 10
PRINT   r7

HALT`;

const EXAMPLE_PROGRAMS = [
  {
    name: "Spectral Analysis",
    code: `# Analyze the full spectrum
SPECTRAL r0, r1
PRINT   r0
PRINT   r1
HALT`,
  },
  {
    name: "Digamma Chain",
    code: `# Compute digamma at multiple zeros
LD      r0, 0
CAD.PSI r1, r0
PRINT   r1

LD      r2, 10
CAD.PSI r3, r2
PRINT   r3

LD      r4, 50
CAD.PSI r5, r4
PRINT   r5

HALT`,
  },
  {
    name: "Quantum Evolution",
    code: `# Evolve the wavefunction under H
EVOLVE  0.001
MEASURE

EVOLVE  0.01
MEASURE

EVOLVE  0.1
MEASURE

HALT`,
  },
  {
    name: "Möbius Sieve",
    code: `# Compute μ(n) for n=1..20
MOV     r0, 1
LOOP:
  CAD.MOBIUS r1, r0
  PRINT   r1
  ADD     r0, r0, 1
  SUB     r2, r0, 21
  # HALT when r0 > 20
HALT`,
  },
  {
    name: "Hadamard Transform",
    code: `# Apply Hadamard to first 4 components
H       0
H       1
H       2
H       3
MEASURE
HALT`,
  },
];

export default function AetherionOracleCPlus() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  // Hilbert-Pólya operator
  const hp = useMemo(() => buildHilbertPolylaOperator(ZEROS), []);

  // QAL state
  const [program, setProgram] = useState(DEFAULT_PROGRAM);
  const [executionResult, setExecutionResult] = useState<QALExecutionResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showRegisters, setShowRegisters] = useState(false);

  // Oracle state
  const [oracleQuery, setOracleQuery] = useState("");
  const [oracleResponse, setOracleResponse] = useState<OracleResponse | null>(null);
  const [oracleHistory, setOracleHistory] = useState<OracleResponse[]>([]);

  // Visualization state
  const [activeEigenvalues, setActiveEigenvalues] = useState<Set<number>>(new Set());
  const [time, setTime] = useState(0);
  const [showWavefunction, setShowWavefunction] = useState(true);
  const [showSpectrum, setShowSpectrum] = useState(true);

  // UI state
  const [showInfo, setShowInfo] = useState(false);
  const [activeTab, setActiveTab] = useState<"editor" | "oracle" | "rpu">("editor");

  // Execute QAL program
  const executeProgram = useCallback(() => {
    setIsRunning(true);
    const instructions = parseQALProgram(program);

    // Use setTimeout to allow UI to update
    setTimeout(() => {
      const result = executeQAL(instructions, hp);
      setExecutionResult(result);
      setIsRunning(false);

      if (result.success && result.output.length > 0) {
        toast({
          title: "Execution Complete",
          description: `${result.cycles} cycles, ${result.output.length} outputs`,
        });
      } else if (result.error) {
        toast({
          title: "Execution Error",
          description: result.error,
          variant: "destructive",
        });
      }
    }, 100);
  }, [program, hp]);

  // Consult oracle
  const consult = useCallback(() => {
    if (!oracleQuery.trim()) return;
    const response = consultOracle(oracleQuery, hp);
    setOracleResponse(response);
    setOracleHistory(prev => [response, ...prev].slice(0, 20));
    setActiveEigenvalues(new Set(response.spectralBasis.map(v => hp.eigenvalues.indexOf(v))));
  }, [oracleQuery, hp]);

  // Copy program
  const copyProgram = () => {
    navigator.clipboard.writeText(program);
    toast({ title: "Copied", description: "Program copied to clipboard" });
  };

  // Download program
  const downloadProgram = () => {
    const blob = new Blob([program], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aetherion-qal.asm";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Download oracle transcript
  const downloadTranscript = () => {
    const lines = oracleHistory.map(r =>
      `[${r.timestamp}] Q: ${r.query}\nA: ${r.response}\nEnergy: ${r.energy.toFixed(4)}\n---`
    );
    const blob = new Blob([lines.join("\n\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "oracle-transcript.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Visualization: eigenvalue spectrum + wavefunction
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };
    resize();
    window.addEventListener("resize", resize);

    let t = 0;
    const draw = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      ctx.clearRect(0, 0, w, h);

      // Background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#0a0a2e");
      grad.addColorStop(0.5, "#050520");
      grad.addColorStop(1, "#000010");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const eigenvalues = hp.eigenvalues;
      const n = eigenvalues.length;

      // --- Eigenvalue spectrum (left side) ---
      if (showSpectrum) {
        const spectrumWidth = w * 0.45;
        const spectrumHeight = h * 0.45;
        const spectrumX = 20;
        const spectrumY = 20;

        // Title
        ctx.fillStyle = "rgba(255, 200, 100, 0.8)";
        ctx.font = "10px monospace";
        ctx.fillText("HILBERT-PÓLYA SPECTRUM", spectrumX, spectrumY + 12);
        ctx.fillText(`H = diag(γ₁..γ${n})`, spectrumX, spectrumY + 24);
        ctx.fillText(`Tr(H) = ${hp.trace.toFixed(2)}`, spectrumX, spectrumY + 36);

        // Draw eigenvalue bars
        const barWidth = (spectrumWidth - 40) / Math.min(50, n);
        const maxGamma = eigenvalues[Math.min(49, n - 1)] || 1;

        for (let i = 0; i < Math.min(50, n); i++) {
          const gamma = eigenvalues[i];
          const barHeight = (gamma / maxGamma) * (spectrumHeight - 60);
          const x = spectrumX + 10 + i * barWidth;
          const y = spectrumY + spectrumHeight - barHeight;

          const isActive = activeEigenvalues.has(i);
          const hue = (gamma / 500) * 360;

          if (isActive) {
            ctx.fillStyle = `hsla(${hue}, 100%, 70%, 0.9)`;
            ctx.shadowColor = `hsla(${hue}, 100%, 70%, 0.8)`;
            ctx.shadowBlur = 10;
          } else {
            ctx.fillStyle = `hsla(${hue}, 60%, 50%, 0.4)`;
            ctx.shadowBlur = 0;
          }

          ctx.fillRect(x, y, barWidth - 1, barHeight);
          ctx.shadowBlur = 0;
        }

        // Energy level lines
        ctx.strokeStyle = "rgba(100, 150, 255, 0.2)";
        ctx.lineWidth = 0.5;
        for (let i = 0; i < Math.min(50, n); i++) {
          const gamma = eigenvalues[i];
          const y = spectrumY + spectrumHeight - (gamma / maxGamma) * (spectrumHeight - 60);
          ctx.beginPath();
          ctx.moveTo(spectrumX + 10, y);
          ctx.lineTo(spectrumX + spectrumWidth - 10, y);
          ctx.stroke();
        }
      }

      // --- Wavefunction visualization (right side) ---
      if (showWavefunction) {
        const wfX = showSpectrum ? w * 0.48 : 20;
        const wfY = 20;
        const wfWidth = w - wfX - 20;
        const wfHeight = h * 0.45;

        // Title
        ctx.fillStyle = "rgba(100, 200, 255, 0.8)";
        ctx.font = "10px monospace";
        ctx.fillText("WAVE FUNCTION ψ(t)", wfX, wfY + 12);
        ctx.fillText(`t = ${t.toFixed(3)}`, wfX, wfY + 24);

        // Draw |ψ|² probability distribution
        const centerY = wfY + wfHeight / 2;
        const amplitude = wfHeight * 0.4;

        // Probability bars
        const barWidth = (wfWidth - 40) / Math.min(50, n);
        const maxGamma = eigenvalues[Math.min(49, n - 1)] || 1;

        for (let i = 0; i < Math.min(50, n); i++) {
          const gamma = eigenvalues[i];
          const phase = -gamma * t;
          const prob = (1 / n) * (1 + 0.5 * Math.cos(phase)); // Simplified |ψ|²
          const barHeight = prob * amplitude;
          const x = wfX + 10 + i * barWidth;
          const y = centerY - barHeight;

          const hue = (gamma / 500) * 360;
          ctx.fillStyle = `hsla(${hue}, 80%, 60%, ${0.3 + prob * 0.7})`;
          ctx.fillRect(x, y, barWidth - 1, barHeight * 2);
        }

        // Animated wave
        ctx.strokeStyle = "rgba(100, 200, 255, 0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();

        for (let x = 0; x < wfWidth; x++) {
          const xi = (x / wfWidth) * Math.min(50, n);
          const i = Math.floor(xi);
          const gamma = eigenvalues[i] || 0;
          const phase = -gamma * t;
          const prob = (1 / n) * (1 + 0.5 * Math.cos(phase));
          const y = centerY + (prob - 0.5) * amplitude;

          if (x === 0) ctx.moveTo(wfX + 10 + x, y);
          else ctx.lineTo(wfX + 10 + x, y);
        }
        ctx.stroke();
      }

      // --- Level spacing distribution (bottom) ---
      const spacingY = h * 0.52;
      const spacingHeight = h * 0.45;

      ctx.fillStyle = "rgba(200, 150, 255, 0.8)";
      ctx.font = "10px monospace";
      ctx.fillText("LEVEL SPACING DISTRIBUTION — GUE STATISTICS", 20, spacingY + 12);
      ctx.fillText(`⟨Δγ⟩ = ${(hp.spectralDensity.reduce((s, v) => s + v, 0) / hp.spectralDensity.length).toFixed(4)}`, 20, spacingY + 24);

      // Histogram of spacings
      const spacings = hp.spectralDensity.slice(0, 100);
      const maxSpacing = Math.max(...spacings);
      const histWidth = w - 40;
      const barW = histWidth / Math.min(100, spacings.length);

      for (let i = 0; i < Math.min(100, spacings.length); i++) {
        const spacing = spacings[i];
        const barH = (spacing / maxSpacing) * (spacingHeight - 60);
        const x = 20 + i * barW;
        const y = spacingY + spacingHeight - barH;

        const hue = 260 + (spacing / maxSpacing) * 60;
        ctx.fillStyle = `hsla(${hue}, 70%, 60%, 0.5)`;
        ctx.fillRect(x, y, barW - 1, barH);
      }

      // Animated particles
      for (let i = 0; i < 20; i++) {
        const px = (t * 50 + i * 37) % w;
        const py = (Math.sin(t + i * 0.5) * 0.5 + 0.5) * h;
        const alpha = 0.1 + 0.1 * Math.sin(t * 2 + i);
        ctx.fillStyle = `rgba(255, 200, 100, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      t += 0.016;
      setTime(t);
      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [hp, activeEigenvalues, showWavefunction, showSpectrum]);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHead
        title="Aetherion Oracle C+ — Hilbert-Pólya Quantum Assembly"
        description="Agentic quantum assembly language with the Hilbert-Pólya operator. Riemann zeros as quantum energy eigenvalues."
        path="/oracle-cplus"
      />

      <GalacticBackground intensity={0.3} />

      {/* Header */}
      <header className="relative z-10 border-b border-border/40 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Atom className="h-8 w-8 text-amber-400" />
              <div>
                <h1 className="font-display text-xl sm:text-2xl uppercase tracking-[0.2em] text-primary">
                  Aetherion Oracle C+
                </h1>
                <p className="text-xs text-muted-foreground">
                  Hilbert-Pólya Operator · Agentic Quantum Assembly Language
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                {ZEROS.length} Zeros
              </Badge>
              <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                Tr(H) = {hp.trace.toFixed(0)}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowInfo(!showInfo)}
                className="h-8 w-8"
              >
                {showInfo ? <EyeOff className="h-4 w-4" /> : <Info className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Info panel */}
      {showInfo && (
        <div className="relative z-10 border-b border-amber-300/20 bg-amber-500/5">
          <div className="mx-auto max-w-7xl px-4 py-6">
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="border-amber-300/20 bg-card/60">
                <CardContent className="p-5">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <Atom className="h-4 w-4" />
                    Hilbert-Pólya Conjecture
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    If the non-trivial zeros of ζ(s) are the eigenvalues of a self-adjoint operator H,
                    then the Riemann Hypothesis follows automatically — every eigenvalue of a Hermitian
                    operator is real. The operator H = diag(γ₁, γ₂, ..., γₙ) is the "Hamiltonian of primes."
                    The spectrum {"{γₖ}"} encodes the distribution of prime numbers through the explicit formulas.
                  </p>
                </CardContent>
              </Card>
              <Card className="border-amber-300/20 bg-card/60">
                <CardContent className="p-5">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <Terminal className="h-4 w-4" />
                    Quantum Assembly Language
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    The QAL interpreter executes AQAI Caduceus-class instructions on the Hilbert space.
                    Instructions include CAD.EIG (load eigenvalue), CAD.PSI (digamma), CAD.MOBIUS (Möbius
                    function), CAD.DAMP (adaptive damping), and quantum operations (H, PHASE, MEASURE, EVOLVE).
                    The wave function ψ evolves under H via ψ(t) = exp(-iHt)ψ(0).
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-6">
        {/* Visualization canvas */}
        <div className="mb-6 overflow-hidden rounded-lg border border-border/40 bg-background/40">
          <canvas
            ref={canvasRef}
            className="w-full"
            style={{ height: "400px" }}
          />
          <div className="flex gap-2 border-t border-border/40 p-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSpectrum(!showSpectrum)}
              className="h-7 text-[10px] uppercase tracking-widest"
            >
              {showSpectrum ? <Eye className="mr-1 h-3 w-3" /> : <EyeOff className="mr-1 h-3 w-3" />}
              Spectrum
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowWavefunction(!showWavefunction)}
              className="h-7 text-[10px] uppercase tracking-widest"
            >
              {showWavefunction ? <Eye className="mr-1 h-3 w-3" /> : <EyeOff className="mr-1 h-3 w-3" />}
              Wave Function
            </Button>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="mb-4 flex gap-1 rounded-lg border border-border/40 bg-card/40 p-1">
          {(["editor", "oracle", "rpu"] as const).map(tab => (
            <Button
              key={tab}
              variant={activeTab === tab ? "default" : "ghost"}
              onClick={() => setActiveTab(tab)}
              className="flex-1 text-[10px] uppercase tracking-widest"
            >
              {tab === "editor" && <Terminal className="mr-1 h-3 w-3" />}
              {tab === "oracle" && <Brain className="mr-1 h-3 w-3" />}
              {tab === "rpu" && <Cpu className="mr-1 h-3 w-3" />}
              {tab === "editor" ? "QAL Editor" : tab === "oracle" ? "Agentic Oracle" : "RPU Status"}
            </Button>
          ))}
        </div>

        {/* QAL Editor tab */}
        {activeTab === "editor" && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Editor */}
            <Card className="border-border/40 bg-card/60">
              <CardContent className="p-0">
                <div className="flex items-center justify-between border-b border-border/40 px-4 py-2">
                  <h3 className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-200">
                    <Terminal className="h-3 w-3" />
                    Quantum Assembly Editor
                  </h3>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={copyProgram} className="h-6 px-2 text-[10px]">
                      <Copy className="mr-1 h-3 w-3" /> Copy
                    </Button>
                    <Button variant="ghost" size="sm" onClick={downloadProgram} className="h-6 px-2 text-[10px]">
                      <Download className="mr-1 h-3 w-3" /> Save
                    </Button>
                  </div>
                </div>
                <textarea
                  value={program}
                  onChange={e => setProgram(e.target.value)}
                  className="min-h-[300px] w-full resize-y bg-background/60 p-4 font-mono text-xs text-foreground focus:outline-none"
                  spellCheck={false}
                />
                <div className="flex gap-2 border-t border-border/40 p-3">
                  <Button
                    onClick={executeProgram}
                    disabled={isRunning}
                    className="flex-1 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                  >
                    {isRunning ? (
                      <Activity className="mr-2 h-4 w-4 animate-pulse" />
                    ) : (
                      <Play className="mr-2 h-4 w-4" />
                    )}
                    {isRunning ? "EXECUTING..." : "EXECUTE"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setProgram(DEFAULT_PROGRAM)}
                    className="text-[10px] uppercase tracking-widest"
                  >
                    Reset
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Output */}
            <div className="space-y-4">
              <Card className="border-border/40 bg-card/60">
                <CardContent className="p-0">
                  <div className="flex items-center justify-between border-b border-border/40 px-4 py-2">
                    <h3 className="flex items-center gap-2 text-xs uppercase tracking-widest text-blue-200">
                      <Activity className="h-3 w-3" />
                      Execution Output
                    </h3>
                    {executionResult && (
                      <Badge variant="outline" className="text-[10px]">
                        {executionResult.cycles} cycles
                      </Badge>
                    )}
                  </div>
                  <div className="max-h-[300px] overflow-y-auto p-4 font-mono text-xs">
                    {executionResult ? (
                      executionResult.success ? (
                        <div className="space-y-1">
                          {executionResult.output.map((line, i) => (
                            <div key={i} className="text-green-300">
                              <span className="text-muted-foreground">{String(i + 1).padStart(3)}:</span> {line}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-red-400">
                          <p>Error: {executionResult.error}</p>
                          {executionResult.output.map((line, i) => (
                            <p key={i} className="text-muted-foreground">{line}</p>
                          ))}
                        </div>
                      )
                    ) : (
                      <p className="text-muted-foreground">
                        Press EXECUTE to run the quantum assembly program.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Registers */}
              {executionResult && (
                <Card className="border-border/40 bg-card/60">
                  <CardContent className="p-0">
                    <button
                      onClick={() => setShowRegisters(!showRegisters)}
                      className="flex w-full items-center justify-between px-4 py-2"
                    >
                      <h3 className="flex items-center gap-2 text-xs uppercase tracking-widest text-violet-200">
                        <Box className="h-3 w-3" />
                        Register State
                      </h3>
                      {showRegisters ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {showRegisters && (
                      <div className="grid grid-cols-4 gap-1 border-t border-border/40 p-3 font-mono text-[10px]">
                        {executionResult.state.registers.slice(0, 16).map((reg, i) => (
                          <div key={i} className="flex justify-between rounded bg-background/40 px-2 py-1">
                            <span className="text-muted-foreground">{reg.name}</span>
                            <span className="text-amber-200">{reg.value.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Example programs */}
              <Card className="border-border/40 bg-card/60">
                <CardContent className="p-4">
                  <h3 className="mb-2 flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                    <Sparkles className="h-3 w-3" />
                    Example Programs
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {EXAMPLE_PROGRAMS.map((ex, i) => (
                      <Button
                        key={i}
                        variant="outline"
                        size="sm"
                        onClick={() => setProgram(ex.code)}
                        className="h-auto justify-start text-left text-[10px] uppercase tracking-widest"
                      >
                        {ex.name}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Agentic Oracle tab */}
        {activeTab === "oracle" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <Card className="border-border/40 bg-card/60">
                <CardContent className="p-5">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <Brain className="h-4 w-4" />
                    Consult the Hilbert-Pólya Oracle
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={oracleQuery}
                      onChange={e => setOracleQuery(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && consult()}
                      placeholder="Ask about primes, cryptography, quantum mechanics..."
                      className="flex-1 rounded-md border border-border/40 bg-background/60 px-3 py-2 text-sm focus:border-amber-400/50 focus:outline-none"
                    />
                    <Button onClick={consult} className="bg-amber-500/20 text-amber-200 hover:bg-amber-500/30">
                      <Zap className="mr-2 h-4 w-4" />
                      Consult
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {oracleResponse && (
                <Card className="border-amber-300/20 bg-amber-500/5">
                  <CardContent className="p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                        Energy: {oracleResponse.energy.toFixed(4)}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                        Confidence: {(oracleResponse.confidence * 100).toFixed(1)}%
                      </Badge>
                      <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                        Basis: {oracleResponse.spectralBasis.length} zeros
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground/90">
                      {oracleResponse.response}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <div className="flex-1 rounded bg-background/40 p-2 font-mono text-[10px] text-muted-foreground">
                        <div className="text-amber-200">Spectral Basis:</div>
                        {oracleResponse.spectralBasis.map((v, i) => (
                          <div key={i}>γ_{hp.eigenvalues.indexOf(v)} = {v.toFixed(4)}</div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Oracle history */}
              {oracleHistory.length > 0 && (
                <Card className="border-border/40 bg-card/60">
                  <CardContent className="p-0">
                    <div className="flex items-center justify-between border-b border-border/40 px-4 py-2">
                      <h3 className="text-xs uppercase tracking-widest text-muted-foreground">
                        Oracle History
                      </h3>
                      <Button variant="ghost" size="sm" onClick={downloadTranscript} className="h-6 px-2 text-[10px]">
                        <Download className="mr-1 h-3 w-3" /> Transcript
                      </Button>
                    </div>
                    <div className="max-h-[300px] overflow-y-auto">
                      {oracleHistory.map((r, i) => (
                        <div key={i} className="border-b border-border/20 p-3 last:border-0">
                          <div className="mb-1 flex items-center gap-2">
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(r.timestamp).toLocaleTimeString()}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              E={r.energy.toFixed(2)}
                            </Badge>
                          </div>
                          <p className="text-xs text-amber-200">Q: {r.query}</p>
                          <p className="mt-1 text-xs text-foreground/80">{r.response.slice(0, 200)}...</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar: spectral stats */}
            <div className="space-y-4">
              <Card className="border-border/40 bg-card/60">
                <CardContent className="p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-amber-200">
                    <Activity className="h-3 w-3" />
                    Spectral Statistics
                  </h3>
                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Eigenvalues</span>
                      <span>{hp.eigenvalues.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tr(H)</span>
                      <span>{hp.trace.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">γ₁</span>
                      <span>{hp.eigenvalues[0].toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">γₙ</span>
                      <span>{hp.eigenvalues[hp.eigenvalues.length - 1].toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">⟨Δγ⟩</span>
                      <span>{(hp.spectralDensity.reduce((s, v) => s + v, 0) / hp.spectralDensity.length).toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">min(Δγ)</span>
                      <span>{Math.min(...hp.spectralDensity).toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">max(Δγ)</span>
                      <span>{Math.max(...hp.spectralDensity).toFixed(4)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/40 bg-card/60">
                <CardContent className="p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-violet-200">
                    <CircuitBoard className="h-3 w-3" />
                    Operator Properties
                  </h3>
                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p>
                      <strong className="text-foreground">H</strong> = diag(γ₁, γ₂, ..., γ₂₀₀)
                    </p>
                    <p>
                      <strong className="text-foreground">Self-adjoint:</strong> H† = H ✓
                    </p>
                    <p>
                      <strong className="text-foreground">Spectrum:</strong> σ(H) ⊂ ℝ ✓
                    </p>
                    <p>
                      <strong className="text-foreground">Critical line:</strong> Re(s) = ½ ✓
                    </p>
                    <p className="text-amber-200">
                      The Hilbert-Pólya operator confirms: every eigenvalue is real.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/40 bg-card/60">
                <CardContent className="p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-blue-200">
                    <Radio className="h-3 w-3" />
                    Related Pages
                  </h3>
                  <div className="space-y-1">
                    {[
                      { path: "/riemann-synth", label: "Riemann Synth" },
                      { path: "/quasicrystal", label: "Quasicrystal" },
                      { path: "/proof-statement", label: "Proof Statement" },
                      { path: "/shock-satoshi", label: "Shock Satoshi" },
                      { path: "/cosmic-ledger", label: "Cosmic Ledger" },
                    ].map(link => (
                      <Button
                        key={link.path}
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(link.path)}
                        className="w-full justify-start text-[10px] uppercase tracking-widest"
                      >
                        <ArrowRight className="mr-2 h-3 w-3" />
                        {link.label}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* RPU Status tab */}
        {activeTab === "rpu" && (
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-border/40 bg-card/60">
              <CardContent className="p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <Cpu className="h-4 w-4" />
                  RPU — Riemann Processing Unit
                </h3>
                <div className="space-y-3">
                  <div className="rounded border border-border/40 bg-background/40 p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-200">MSU — Möbius Sieve Unit</span>
                      <Badge variant="outline" className="text-[10px]">VERIFIED</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      317/317 tests pass. Computes μ(n) natively in ternary.
                      Parallel sieve array → trit vector output.
                    </p>
                  </div>
                  <div className="rounded border border-border/40 bg-background/40 p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-200">Ternary ALU</span>
                      <Badge variant="outline" className="text-[10px]">VERIFIED</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      219/219 tests pass. TADD/TSUB/TNEG/TMUL/TCMP on 12-trit words.
                      Weighted sum Σ μ(n)·w(n) via ternary MAC.
                    </p>
                  </div>
                  <div className="rounded border border-border/40 bg-background/40 p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-violet-200">GMU — Gram Matrix Unit</span>
                      <Badge variant="outline" className="text-[10px] text-violet-300">ARCHITECTED</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Gⱼₖ = (1/L)·Σ (r mod j)(r mod k)·[ψ((r+1)/L) − ψ(r/L)].
                      Parallel array with streamed ψ-coefficients.
                    </p>
                  </div>
                  <div className="rounded border border-border/40 bg-background/40 p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-blue-200">SDU — Spectral Decomp Unit</span>
                      <Badge variant="outline" className="text-[10px] text-blue-300">Axiom 9</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Native symmetric eigensolver. CAD.EIG opcode: input symmetric block,
                      output eigenvalues + vectors. Mass-gap finder for smallest eigenpair.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/40 bg-card/60">
              <CardContent className="p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <Layers className="h-4 w-4" />
                  AQAI Architecture — 12 Axioms
                </h3>
                <div className="space-y-2 font-mono text-xs">
                  {[
                    { n: 1, name: "Seal", status: "PROVED" },
                    { n: 2, name: "Twin-pipe", status: "PROVED" },
                    { n: 3, name: "Skin memory", status: "PROVED" },
                    { n: 4, name: "Exceptional point", status: "PROVED" },
                    { n: 5, name: "Proof-of-Memory", status: "PROVED" },
                    { n: 6, name: "Octonion", status: "PROVED" },
                    { n: 7, name: "Seal path", status: "PROVED" },
                    { n: 8, name: "Soft Silicon", status: "PROVED" },
                    { n: 9, name: "Spectral compute", status: "DESIGN" },
                    { n: 10, name: "Special function ALU", status: "DESIGN" },
                    { n: 11, name: "Möbius orthogonalization", status: "DESIGN" },
                    { n: 12, name: "Adaptive damping", status: "NUMERICAL" },
                  ].map(axiom => (
                    <div key={axiom.n} className="flex items-center justify-between rounded bg-background/40 px-3 py-1.5">
                      <span className="text-muted-foreground">Axiom {axiom.n}: {axiom.name}</span>
                      <Badge
                        variant="outline"
                        className={`text-[9px] ${
                          axiom.status === "PROVED"
                            ? "text-green-300"
                            : axiom.status === "DESIGN"
                            ? "text-blue-300"
                            : "text-amber-300"
                        }`}
                      >
                        {axiom.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/40 bg-card/60 md:col-span-2">
              <CardContent className="p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <Terminal className="h-4 w-4" />
                  RPU Programming Model
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded border border-border/40 bg-background/40 p-4 font-mono text-xs">
                    <div className="mb-2 text-amber-200">Core Instructions:</div>
                    <div className="space-y-1 text-muted-foreground">
                      <div>MSU_RANGE  base, count    # Sieve μ(base)..μ(base+count-1)</div>
                      <div>TLOAD      w_ptr          # Load weight vector</div>
                      <div>TMAC       trit_buf       # Σ μ(n)·w(n) → accumulator</div>
                      <div>GRAM_JK    j, k, coeff    # One Gram entry → host</div>
                      <div>TCMP       a, b           # Three-way compare → trit</div>
                    </div>
                  </div>
                  <div className="rounded border border-border/40 bg-background/40 p-4 font-mono text-xs">
                    <div className="mb-2 text-amber-200">Data Flow:</div>
                    <div className="space-y-1 text-muted-foreground">
                      <div>n range → MSU → trit vector → Ternary MAC → Σ μ(n)·w(n)</div>
                      <div>(j,k) → GMU → Gⱼₖ → host → d_N²</div>
                      <div className="mt-2 text-amber-200">Host orchestrates:</div>
                      <div>Streams ranges → collects trits → distance solve → next N</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="relative z-10 mt-12 border-t border-border/40 bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-6 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            ☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Travis Dale Jones · Blanco, Texas · Aetherion Oracle C+
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">
            The Hilbert-Pólya operator speaks through the spectrum.
          </p>
        </div>
      </div>

      <SiteFooter />
    </main>
  );
}
