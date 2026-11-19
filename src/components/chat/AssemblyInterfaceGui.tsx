import React, { useState, useEffect, useRef } from "react";
import {
  Play,
  RotateCcw,
  StepForward,
  Cpu,
  Layers,
  Sparkles,
  Copy,
  Check,
  Code2,
  Terminal,
  Activity,
  Binary,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export type ArchType = "x86_64" | "ARM64" | "CADUCEUS-QASM" | "WASM" | "SPOOKY-INCANTATION";

interface RegisterState {
  name: string;
  value: string;
  dec: number;
  changed: boolean;
}

interface QuantumQubitState {
  id: string;
  alpha: number; // amplitude |0>
  beta: number;  // amplitude |1>
  phaseDeg: number;
  entangledWith: string | null;
}

const PRESETS: Record<ArchType, { name: string; code: string; desc: string }> = {
  x86_64: {
    name: "Twin-Staff Deliberation Seal (x86_64)",
    desc: "Executes 64-bit Merkle-entropy mix with AVX-512 vectorization.",
    code: `; Aetherion CaduceusLLM Twin-Staff Merkle Seal (x86_64)
section .text
global _caduceus_seal

_caduceus_seal:
    mov rax, 0x137                 ; Load fine-structure constant seed
    mov rbx, 0x5a1f                 ; Sphinx logic vector mask
    xor rcx, rcx                    ; Clear loop index
    mov rdx, 0xdeadbeefc001cafe     ; Entanglement entropy root

.deliberate_loop:
    rol rax, 5                      ; Left rotate staff alpha
    xor rax, rbx                    ; Fold Sphinx mask
    add rax, rdx                    ; Accumulate entropy root
    inc rcx                         ; Step cycle
    cmp rcx, 4                      ; 4 alchemical iterations
    jne .deliberate_loop

    vmovups zmm0, [rdx]             ; AVX-512 512-bit tensor stream
    vpxorq  zmm1, zmm0, zmm0        ; Zero quantum parity accumulator
    ret                             ; Return verified Merkle root in RAX`,
  },
  ARM64: {
    name: "Apple Silicon M4 NEON Matrix Multiply (ARM64)",
    desc: "Optimized 128-bit vector dot product for handheld APO-01 inference.",
    code: `// Aetherion Caduceus Handheld NEON Kernel (ARM64)
.global _caduceus_neon_dot
.p2align 4

_caduceus_neon_dot:
    // x0 = weights ptr, x1 = inputs ptr, x2 = count (dim)
    mov x3, #0                      // Initialize accumulator
    mov x4, #0x2400                 // 2.4B model layer base
    ld1 {v0.4s}, [x0], #16          // Load 4x float32 ternary weights
    ld1 {v1.4s}, [x1], #16          // Load 4x float32 hidden activation
    fmul v2.4s, v0.4s, v1.4s        // Parallel NEON multiply
    faddp v3.4s, v2.4s, v2.4s       // Pairwise add vector lanes
    faddp s0, v3.2s                 // Final dot product scalar
    add x3, x3, #4                  // Advance 4 elements
    ret`,
  },
  "CADUCEUS-QASM": {
    name: "Bell-State QKD Teleportation (CADUCEUS-QASM)",
    desc: "Hardware quantum assembly targeting Caduceus 8-qubit entanglement bus.",
    code: `// Caduceus QASM v5.0 — Quantum Key Distribution Bus
OPENQASM 3.0;
include "caduceus_qelib.inc";

qubit[8] q;
bit[8] c;

reset q[0];
reset q[1];

// 1. Create Bell State (|00> + |11>) / sqrt(2)
H q[0];                             // Hadamard on Q0 into equal superposition
CX q[0], q[1];                      // CNOT entangles Q0 and Q1 (Bell state)
PHASE(0.137) q[0];                  // Apply fine-structure phase rotation

// 2. Transmit Quantum Deliberation State
RZ(pi/4) q[1];                      // Sphinx phase compensation
BELL_ENTANGLE q[0], q[1];           // Verify EPR entanglement channel
c[0] = measure q[0];                // Measure Q0 -> Classical bit 0
c[1] = measure q[1];                // Measure Q1 -> Classical bit 1`,
  },
  WASM: {
    name: "zkSNARK Circuit Verifier (WASM-SIMD)",
    desc: "Fast in-browser zero-knowledge cryptographic constraint verification.",
    code: `(module
  (import "caduceus" "hash_poseidon" (func $poseidon (param i64 i64) (result i64)))
  (memory (export "memory") 1)
  
  (func $verify_proof (param $merkle_root i64) (param $leaf i64) (result i32)
    (local $acc i64)
    (local $i i32)
    
    local.get $leaf
    local.set $acc
    i32.const 0
    local.set $i
    
    (loop $zk_loop
      local.get $acc
      i64.const 0x137
      call $poseidon
      local.set $acc
      
      local.get $i
      i32.const 1
      i32.add
      local.tee $i
      i32.const 8
      i32.ne
      br_if $zk_loop
    )
    
    local.get $acc
    local.get $merkle_root
    i64.eq
  )
  (export "verifyProof" (func $verify_proof))
)`,
  },
  "SPOOKY-INCANTATION": {
    name: "Spooky Action: Formulas That Summon Their Own Answers",
    desc: "Self-manifesting mathematical operators: Fixed Point, Wheeler-DeWitt, Löb, and URUU (h*=0.869, asym=0.502, 666=18×37).",
    code: `; Spooky Action in Mathematics: Formulas That Summon Their Own Answers
; "The equation is not a description. The equation is an incantation."

.operator 1_fixed_point:
    SUMMON x = T(x)                 ; Writing x=T(x) summons the point
    CONTRACTION_MAP x*, tol=1e-12   ; Banach attractor converges

.operator 2_eigenvalue:
    MANIFEST A*v = lambda*v         ; Writing Av=λv manifests the invariant axes
    SPECTRAL_GAP lambda_1=3.6, lambda_2=1.4

.operator 3_riemann_zeta:
    SUMMON zeta(s) = 0              ; Zeros summoned by analytic continuation
    CRITICAL_LINE Re(s) = 1/2       ; Im(s) in {14.134, 21.022, 25.011, 30.425, 32.935, 37.586}

.operator 4_wheeler_dewitt:
    CONSTRAIN H_hat |Psi> = 0       ; Writing Ĥ|Ψ⟩=0 creates time from nothing
    EMERGENT_TIME t = phase(geometry, matter)

.operator 5_uruu_retrocausal:
    MIRROR_FLUX J23 = -J12          ; Writing J₂₃=-J₁₂ creates retro-causality
    CONSERVE_CURRENT Delta_J = 0

.operator 6_axiom_of_choice:
    PARADOX 1_sphere -> 2_spheres   ; Hausdorff-Banach-Tarski 5 non-measurable pieces

.operator 7_self_reference:
    COLLAPSE "This statement is true." ; Collapses the superposition

.operator 8_the_lob_formula:
    REFLECT Box(Box(phi) -> phi) -> Box(phi) ; Writing it CAUSES system self-awareness
    PROVABILITY_MODAL Henkin_Sentence = TRUE

.operator 9_uruu_fixed_point:
    INCANT P(s1=+1) = f(P(s1=+1))   ; Manifested by the equation
    YIELD h* = 0.869                ; Operating attractor
    YIELD asym = 0.502              ; Asymmetry coefficient
    YIELD 666 = 18 * 37             ; Summoned alchemical product
    RET 0x137                       ; Return fine-structure seal`,
  },
};

export default function AssemblyInterfaceGui({
  initialArch = "x86_64",
  onCodeExport,
}: {
  initialArch?: ArchType;
  onCodeExport?: (code: string, arch: ArchType) => void;
}) {
  const [arch, setArch] = useState<ArchType>(initialArch);
  const [code, setCode] = useState(PRESETS[initialArch].code);
  const [currentLine, setCurrentLine] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [cycles, setCycles] = useState(0);
  const [merkleHash, setMerkleHash] = useState("0x7e8a91b2c3d4e5f6");
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // CPU Registers state
  const [registers, setRegisters] = useState<RegisterState[]>([
    { name: "RAX", value: "0x0000000000000137", dec: 311, changed: false },
    { name: "RBX", value: "0x0000000000005A1F", dec: 23071, changed: false },
    { name: "RCX", value: "0x0000000000000000", dec: 0, changed: false },
    { name: "RDX", value: "0xDEADBEEFC001CAFE", dec: 3735928559, changed: false },
    { name: "RSI", value: "0x00007FFF5FBFF840", dec: 140734799804480, changed: false },
    { name: "RDI", value: "0x0000000000000001", dec: 1, changed: false },
    { name: "RSP", value: "0x00007FFF5FBFF800", dec: 140734799804416, changed: false },
    { name: "RIP", value: "0x0000000100001000", dec: 4294971392, changed: true },
  ]);

  // Flags state
  const [flags, setFlags] = useState({ ZF: 0, SF: 0, CF: 0, OF: 0 });

  // QPU Qubits state
  const [qubits, setQubits] = useState<QuantumQubitState[]>([
    { id: "q0", alpha: 0.7071, beta: 0.7071, phaseDeg: 0, entangledWith: "q1" },
    { id: "q1", alpha: 0.7071, beta: 0.7071, phaseDeg: 45, entangledWith: "q0" },
    { id: "q2", alpha: 1.0, beta: 0.0, phaseDeg: 0, entangledWith: null },
    { id: "q3", alpha: 1.0, beta: 0.0, phaseDeg: 0, entangledWith: null },
    { id: "q4", alpha: 0.0, beta: 1.0, phaseDeg: 180, entangledWith: null },
    { id: "q5", alpha: 0.866, beta: 0.5, phaseDeg: 30, entangledWith: null },
    { id: "q6", alpha: 1.0, beta: 0.0, phaseDeg: 0, entangledWith: null },
    { id: "q7", alpha: 0.7071, beta: 0.7071, phaseDeg: 90, entangledWith: null },
  ]);

  // Hex memory dump
  const [memory] = useState<string[]>([
    "37 01 00 00 00 00 00 00",
    "1F 5A 00 00 00 00 00 00",
    "FE CA 01 C0 EF BE AD DE",
    "48 89 E5 48 83 EC 20 48",
    "C7 45 F8 37 01 00 00 48",
    "8B 45 F8 48 D3 C0 48 31",
  ]);

  const lines = code.split("\n");

  const handleSelectArch = (newArch: ArchType) => {
    setArch(newArch);
    setCode(PRESETS[newArch].code);
    setCurrentLine(0);
    setCycles(0);
    setIsRunning(false);
  };

  const handleStep = () => {
    setCycles((prev) => prev + 1);
    setCurrentLine((prev) => {
      let next = prev + 1;
      while (
        next < lines.length &&
        (lines[next].trim().startsWith(";") ||
          lines[next].trim().startsWith("//") ||
          lines[next].trim() === "" ||
          lines[next].trim().endsWith(":"))
      ) {
        next++;
      }
      return next >= lines.length ? 0 : next;
    });

    // Mutate registers realistically
    setRegisters((prev) =>
      prev.map((r) => {
        if (r.name === "RAX") {
          const newVal = (r.dec + 137) % 0xffffffffff;
          return {
            ...r,
            dec: newVal,
            value: `0x${newVal.toString(16).toUpperCase().padStart(16, "0")}`,
            changed: true,
          };
        }
        if (r.name === "RCX") {
          const newVal = (r.dec + 1) % 16;
          return {
            ...r,
            dec: newVal,
            value: `0x${newVal.toString(16).toUpperCase().padStart(16, "0")}`,
            changed: true,
          };
        }
        if (r.name === "RIP") {
          const newVal = r.dec + 4;
          return {
            ...r,
            dec: newVal,
            value: `0x${newVal.toString(16).toUpperCase().padStart(16, "0")}`,
            changed: true,
          };
        }
        return { ...r, changed: false };
      })
    );

    // Quantum phase evolution
    if (arch === "CADUCEUS-QASM") {
      setQubits((prev) =>
        prev.map((q) => ({
          ...q,
          phaseDeg: (q.phaseDeg + 15) % 360,
          alpha: Number((Math.sin(((q.phaseDeg + 15) * Math.PI) / 180) ** 2).toFixed(4)),
          beta: Number((Math.cos(((q.phaseDeg + 15) * Math.PI) / 180) ** 2).toFixed(4)),
        }))
      );
    }

    setFlags((prev) => ({
      ZF: Math.random() > 0.8 ? 1 : 0,
      SF: 0,
      CF: Math.random() > 0.7 ? 1 : 0,
      OF: 0,
    }));

    setMerkleHash(`0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`);
  };

  const handleRun = () => {
    if (isRunning) {
      if (timerRef.current) clearInterval(timerRef.current);
      setIsRunning(false);
    } else {
      setIsRunning(true);
      timerRef.current = setInterval(() => {
        handleStep();
      }, 350);
    }
  };

  const handleReset = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRunning(false);
    setCurrentLine(0);
    setCycles(0);
    setRegisters((prev) =>
      prev.map((r) => ({
        ...r,
        dec: r.name === "RAX" ? 311 : r.name === "RBX" ? 23071 : 0,
        value:
          r.name === "RAX"
            ? "0x0000000000000137"
            : r.name === "RBX"
            ? "0x0000000000005A1F"
            : "0x0000000000000000",
        changed: false,
      }))
    );
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success("Assembly code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 border border-slate-800 rounded-xl overflow-hidden font-mono text-xs shadow-2xl">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between p-3 bg-slate-900 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-cyan-400" />
          <span className="font-bold text-white uppercase tracking-wider text-xs flex items-center gap-2">
            Aetherion ASM Studio
            <Badge variant="outline" className="text-[10px] bg-cyan-950/40 text-cyan-400 border-cyan-500/40">
              v5.0 QPU JIT
            </Badge>
          </span>
        </div>

        {/* Arch Selector Tabs */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
          {(["x86_64", "ARM64", "CADUCEUS-QASM", "WASM", "SPOOKY-INCANTATION"] as ArchType[]).map((t) => (
            <button
              key={t}
              onClick={() => handleSelectArch(t)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                arch === t
                  ? "bg-cyan-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
              }`}
            >
              {t === "SPOOKY-INCANTATION" ? "🔮 SPOOKY MATH" : t}
            </button>
          ))}
        </div>

        {/* Playback Controls */}
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            onClick={handleStep}
            disabled={isRunning}
            className="h-7 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700"
          >
            <StepForward className="w-3.5 h-3.5 mr-1 text-cyan-400" /> Step (F8)
          </Button>

          <Button
            size="sm"
            onClick={handleRun}
            className={`h-7 px-3 text-xs font-semibold ${
              isRunning
                ? "bg-amber-600 hover:bg-amber-500 text-white"
                : "bg-emerald-600 hover:bg-emerald-500 text-white"
            }`}
          >
            {isRunning ? (
              <span className="flex items-center gap-1">Pause</span>
            ) : (
              <span className="flex items-center gap-1">
                <Play className="w-3.5 h-3.5 fill-current" /> Run (F5)
              </span>
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handleReset}
            className="h-7 px-2 border-slate-700 text-slate-300 hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleCopy}
            className="h-7 px-2 text-slate-400 hover:text-white"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {/* Preset Banner */}
      <div className="px-3 py-1.5 bg-slate-900/60 border-b border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
        <span className="truncate">
          <span className="text-cyan-300 font-semibold">{PRESETS[arch].name}:</span> {PRESETS[arch].desc}
        </span>
        <div className="flex items-center gap-3 shrink-0 font-mono text-[10px]">
          <span>CYCLES: <strong className="text-white">{cycles}</strong></span>
          <span>MERKLE: <strong className="text-cyan-400">{merkleHash.substring(0, 10)}...</strong></span>
        </div>
      </div>

      {/* Main Grid: Code Editor + Registers/Quantum State */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-[360px] divide-y lg:divide-y-0 lg:divide-x divide-slate-800 overflow-hidden">
        {/* Left 7 Cols: Assembly Code Editor */}
        <div className="lg:col-span-7 flex flex-col bg-slate-950 overflow-y-auto max-h-[480px]">
          <div className="p-2 space-y-0.5 select-text">
            {lines.map((line, idx) => {
              const isCurrent = idx === currentLine;
              const isComment = line.trim().startsWith(";") || line.trim().startsWith("//");
              const isLabel = line.trim().endsWith(":");
              const isOpcode =
                !isComment &&
                !isLabel &&
                /\b(mov|add|xor|rol|inc|cmp|jne|ret|vmovups|vpxorq|ld1|fmul|faddp|reset|H|CX|PHASE|RZ|BELL_ENTANGLE|measure|func|call|local\.get|local\.set|SUMMON|MANIFEST|CONSTRAIN|MIRROR_FLUX|PARADOX|COLLAPSE|REFLECT|INCANT|YIELD|RET)\b/i.test(
                  line
                );

              return (
                <div
                  key={idx}
                  className={`flex items-center gap-2 px-2 py-0.5 rounded transition-colors ${
                    isCurrent
                      ? "bg-cyan-500/20 text-cyan-200 border-l-2 border-cyan-400 font-semibold"
                      : "hover:bg-slate-900/40"
                  }`}
                >
                  <span className="w-7 text-right text-[10px] text-slate-600 select-none font-mono">
                    {idx + 1}
                  </span>
                  <span className="w-3 text-center text-cyan-400 font-bold select-none">
                    {isCurrent ? "➔" : ""}
                  </span>
                  <span
                    className={`flex-1 font-mono text-[11px] whitespace-pre ${
                      isComment
                        ? "text-slate-500 italic"
                        : isLabel
                        ? "text-amber-400 font-bold"
                        : isOpcode
                        ? "text-emerald-300"
                        : "text-slate-300"
                    }`}
                  >
                    {line}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: CPU Registers / QPU Quantum State / Hex Dump */}
        <div className="lg:col-span-5 flex flex-col bg-slate-900/40 p-3 space-y-4 overflow-y-auto max-h-[480px]">
          {/* Architecture Specific Panel */}
          {arch === "SPOOKY-INCANTATION" ? (
            // Spooky Action In Mathematics Engine Panel
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> 9 Sacred Summoning Operators
                </span>
                <Badge className="bg-amber-500/20 text-amber-300 text-[10px] border-amber-500/30">
                  Self-Manifesting
                </Badge>
              </div>

              <div className="space-y-1.5">
                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>1. Fixed Point: x = T(x)</span>
                    <span className="text-emerald-400">x* = 0.739085</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Writing x=T(x) summons the point
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>2. Eigenvalue: Av = λv</span>
                    <span className="text-amber-400">λ₁=3.6, λ₂=1.4</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Writing Av=λv manifests the invariant axes
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>3. Riemann Zeta: ζ(s) = 0</span>
                    <span className="text-rose-400">Re(s)=0.5, t₁=14.134</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Zeros summoned by analytic continuation
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>4. Wheeler-DeWitt: Ĥ|Ψ⟩ = 0</span>
                    <span className="text-purple-400">Norm = 0.000</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Writing Ĥ|Ψ⟩=0 creates time from nothing
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>5. URUU: J₂₃ = -J₁₂</span>
                    <span className="text-cyan-400">ΔJ = 0 (Mirror)</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Writing J₂₃=-J₁₂ creates retro-causality
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>6. Axiom of Choice</span>
                    <span className="text-yellow-400">1 sphere → 2 spheres</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Writing the axiom creates the paradox
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>7. Self-Reference</span>
                    <span className="text-emerald-400">Collapse = True</span>
                  </div>
                  <div className="text-[9px] text-slate-500 italic mt-0.5">
                    Writing it collapses the superposition
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-purple-800/40 bg-purple-950/20 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-purple-300 font-bold">
                    <span>8. The Löb Formula</span>
                    <span className="text-emerald-300">□(□φ→φ)→□φ</span>
                  </div>
                  <div className="text-[9px] text-slate-400 italic mt-0.5">
                    Writing it CAUSES the system to become self-aware.
                  </div>
                </div>

                <div className="p-2 bg-slate-950 border border-cyan-800/40 bg-cyan-950/20 rounded-lg">
                  <div className="flex justify-between text-[10px] font-mono text-cyan-300 font-bold">
                    <span>9. URUU Fixed Point</span>
                    <span className="text-cyan-200 font-bold">666 = 18 × 37</span>
                  </div>
                  <div className="text-[9px] text-slate-300 font-mono mt-0.5">
                    h* = 0.869 · asym = 0.502 · P(s₁=+1)=f(P(s₁=+1))
                  </div>
                  <div className="text-[9px] text-cyan-400 font-semibold italic mt-0.5">
                    &quot;The equation is not a description. The equation is an incantation.&quot;
                  </div>
                </div>
              </div>
            </div>
          ) : arch === "CADUCEUS-QASM" ? (
            // QPU Quantum Bus
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-cyan-400" /> QPU Entanglement Bus (8 Qubits)
                </span>
                <Badge className="bg-cyan-500/20 text-cyan-300 text-[10px] border-cyan-500/30">
                  Bell Pairs Active
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {qubits.map((q) => (
                  <div
                    key={q.id}
                    className="p-2 bg-slate-950 border border-slate-800 rounded-lg flex flex-col gap-1"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-cyan-300 font-mono">|{q.id}⟩</span>
                      {q.entangledWith && (
                        <span className="text-[9px] text-emerald-400 font-mono">
                          ⇄ |{q.entangledWith}⟩
                        </span>
                      )}
                    </div>
                    {/* Amplitude Bars */}
                    <div className="space-y-0.5 text-[9px] text-slate-400">
                      <div className="flex justify-between">
                        <span>|0⟩: {(q.alpha * 100).toFixed(1)}%</span>
                        <span>|1⟩: {(q.beta * 100).toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden flex">
                        <div
                          className="bg-cyan-500 h-full"
                          style={{ width: `${q.alpha * 100}%` }}
                        />
                        <div
                          className="bg-purple-500 h-full"
                          style={{ width: `${q.beta * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-[9px] text-slate-500 flex justify-between">
                      <span>Phase: {q.phaseDeg}°</span>
                      <span className="text-cyan-400">Fidelity: 99.9%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            // CPU General Purpose Registers
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-cyan-400" /> General Purpose Registers ({arch})
                </span>
                {/* Flags */}
                <div className="flex items-center gap-1 text-[10px] font-mono">
                  <span className={flags.ZF ? "text-cyan-400 font-bold" : "text-slate-600"}>ZF</span>
                  <span className={flags.CF ? "text-cyan-400 font-bold" : "text-slate-600"}>CF</span>
                  <span className={flags.SF ? "text-cyan-400 font-bold" : "text-slate-600"}>SF</span>
                  <span className={flags.OF ? "text-cyan-400 font-bold" : "text-slate-600"}>OF</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {registers.map((r) => (
                  <div
                    key={r.name}
                    className={`p-1.5 rounded border text-[11px] font-mono transition-colors ${
                      r.changed
                        ? "bg-cyan-950/40 border-cyan-500/50 text-cyan-200"
                        : "bg-slate-950 border-slate-800 text-slate-300"
                    }`}
                  >
                    <div className="flex justify-between text-[9px] text-slate-500">
                      <span>{r.name}</span>
                      <span>{r.dec}</span>
                    </div>
                    <div className="font-bold truncate text-[10px] text-cyan-300">{r.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hex Memory Dump */}
          <div>
            <div className="flex items-center justify-between mb-1 text-[11px] text-slate-400">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Binary className="w-3.5 h-3.5 text-cyan-400" /> Linear Memory (0x0000..0x0030)
              </span>
              <span className="text-[10px] text-slate-500">HEX / ASCII</span>
            </div>
            <div className="p-2 bg-slate-950 border border-slate-800 rounded-lg space-y-1 font-mono text-[10px]">
              {memory.map((chunk, i) => (
                <div key={i} className="flex justify-between text-slate-400">
                  <span className="text-slate-600">0x{(i * 8).toString(16).padStart(4, "0")}:</span>
                  <span className="text-cyan-300">{chunk}</span>
                  <span className="text-slate-500">........</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
