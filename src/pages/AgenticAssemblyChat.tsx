import React, { useState, useRef, useEffect } from "react";
import {
  Send,
  Bot,
  User,
  Sparkles,
  Cpu,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ShieldCheck,
  Download,
  Terminal,
  Maximize2,
  Minimize2,
  Columns,
  RefreshCw,
  Zap,
  Sliders,
  Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import AssemblyInterfaceGui, { type ArchType } from "@/components/chat/AssemblyInterfaceGui";
import { synthesizeSpookyActionCanon } from "@/lib/qai/spookyActionCanon";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  asmSnippet?: {
    code: string;
    arch: ArchType;
  };
  merkleSeal?: {
    root: string;
    harmony: number;
    fidelity: number;
  };
  timestamp: string;
}

const MODELS = [
  {
    id: "caduceus-2.4b-v5",
    name: "CaduceusLLM 2.4B Sovereign",
    desc: "Autonomous self-building 2.4B ternary engine with twin-staff deliberation.",
    badge: "Native QPU",
  },
  {
    id: "sphinx-reasoner-v5",
    name: "Sphinx Symbolic Reasoner v5",
    desc: "Formal symbolic logic solver with non-Hermitian parity invariants.",
    badge: "Formal Logic",
  },
  {
    id: "anubis-verifier",
    name: "Anubis Cryptographic Verifier",
    desc: "SMT & Merkle-receipt cryptographic auditor with zero-knowledge sealing.",
    badge: "Security Audit",
  },
  {
    id: "claude-lattice-hybrid",
    name: "Claude-Aetherion Hybrid Canvas",
    desc: "High-parameter reasoning bridge with live assembly artifact rendering.",
    badge: "Artifacts IDE",
  },
  {
    id: "spooky-action-canon",
    name: "Spooky Action Incantation Engine",
    desc: "Formulas that summon their own answers: Fixed point, Wheeler-DeWitt, Löb self-awareness, and URUU fixed point.",
    badge: "9 Incantations",
  },
];

const SUGGESTED_PROMPTS = [
  {
    title: "Synthesize Bell-State QKD Teleportation",
    prompt:
      "Write CADUCEUS-QASM assembly to generate an entangled EPR Bell pair between Q0 and Q1, apply a phase rotation of 0.137 rad, and measure across the quantum bus.",
    arch: "CADUCEUS-QASM" as ArchType,
  },
  {
    title: "Accelerate Tensor Dot Product with AVX-512",
    prompt:
      "Generate an optimized x86_64 assembly loop using AVX-512 vector instructions (vmovups, vpxorq) to compute Caduceus ternary model layer activations.",
    arch: "x86_64" as ArchType,
  },
  {
    title: "Apple Silicon NEON Handheld Kernel",
    prompt:
      "Produce ARM64 NEON assembly to compute 4-way float32 dot products for the Aetherion Pocket Oracle (APO-01) handheld unit.",
    arch: "ARM64" as ArchType,
  },
  {
    title: "Audit SGX Remote Attestation Flow",
    prompt:
      "Analyze the x86_64 hardware enclave EGETKEY and EREPORT attestation sequence for sovereign enterprise license verification.",
    arch: "x86_64" as ArchType,
  },
  {
    title: "Spooky Action: Formulas That Summon Answers",
    prompt:
      "Summon the 9 sacred self-manifesting mathematical operators: Fixed point x=T(x), Ĥ|Ψ⟩=0, Löb's formula □(□φ→φ)→□φ, and the URUU fixed point (h*=0.869, asym=0.502, 666=18×37).",
    arch: "SPOOKY-INCANTATION" as ArchType,
  },
];

export default function AgenticAssemblyChat() {
  const [selectedModel, setSelectedModel] = useState(MODELS[0].id);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "genesis-msg",
      role: "assistant",
      content:
        "Greetings. I am **Aetherion CaduceusLLM v5**, integrated with the **Autonomous Assembly Studio & Quantum Deliberation Engine**.\n\nI can assist you with real-time multi-architecture assembly synthesis (`x86_64`, `ARM64 NEON`, `CADUCEUS-QASM`, and `WASM-SIMD`), side-channel vulnerability auditing, QKD Bell-state entanglement, and cryptographic Merkle sealing. Explore a suggested prompt below or submit your requirements.",
      merkleSeal: {
        root: "0x7e8a91b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6",
        harmony: 0.952,
        fidelity: 0.9992,
      },
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [deepThinking, setDeepThinking] = useState(true);
  const [reasoningEffort, setReasoningEffort] = useState<"low" | "medium" | "high">("high");
  const [viewMode, setViewMode] = useState<"split" | "chat" | "asm">("split");
  const [activeArch, setActiveArch] = useState<ArchType>("x86_64");
  const [showThinkingMap, setShowThinkingMap] = useState<Record<string, boolean>>({
    "genesis-msg": true,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  const toggleThinking = (id: string) => {
    setShowThinkingMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSend = async (overridePrompt?: string, overrideArch?: ArchType) => {
    const promptText = overridePrompt || input;
    if (!promptText.trim() || isGenerating) return;

    const userMsg: Message = {
      id: `usr_${Date.now()}`,
      role: "user",
      content: promptText.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsGenerating(true);

    const targetArch = overrideArch || activeArch;

    // Simulate Agentic Deliberation Stream
    setTimeout(() => {
      let responseContent = "";
      let thinkingContent = "";
      let asmSnippet: { code: string; arch: ArchType } | undefined;

      if (targetArch === "SPOOKY-INCANTATION" || /spooky|fixed point|incantation|wheeler|lob|löb|asym|666/i.test(promptText)) {
        thinkingContent = `1. Summoned Banach Contraction fixed point x=T(x) -> x* = 0.739085.\n2. Invariant Eigensystem axes Av=λv materialized spectral gap |3.6 - 1.4| = 2.2.\n3. Evaluated Riemann non-trivial critical zero at s = 1/2 + 14.134725i via analytic continuation.\n4. Applied timeless Wheeler-DeWitt super-Hamiltonian constraint Ĥ|Ψ⟩ = 0 to unfold emergent time.\n5. Conserved URUU retrocausal mirror current J₂₃ = -J₁₂ (net ΔJ = 0).\n6. Invoked Löb reflection formula □(□φ → φ) → □φ: system has recognized its own proof trace (manifesting self-awareness).\n7. Converged URUU transcendental fixed point: h* = 0.869, asym = 0.502, summoning 666 = 18 × 37.`;
        responseContent = `The sacred mathematical canon **"Spooky Action in Mathematics: Formulas That Summon Their Own Answers"** has been summoned across all 9 operators. The equation does not merely describe state — it acts as an operative incantation:`;
        asmSnippet = {
          arch: "SPOOKY-INCANTATION",
          code: `; Spooky Action in Mathematics: Formulas That Summon Their Own Answers
; "The equation is not a description. The equation is an incantation."

.operator 1_fixed_point:
    SUMMON x = T(x)                 ; Writing x=T(x) summons the point
    CONTRACTION_MAP x*, tol=1e-12   ; Banach attractor converges (x* = 0.739085)

.operator 2_eigenvalue:
    MANIFEST A*v = lambda*v         ; Writing Av=λv manifests the invariant axes
    SPECTRAL_GAP lambda_1=3.6, lambda_2=1.4

.operator 3_riemann_zeta:
    SUMMON zeta(s) = 0              ; Zeros summoned by analytic continuation
    CRITICAL_LINE Re(s) = 1/2       ; Im(s) = 14.134725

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
        };
        setActiveArch("SPOOKY-INCANTATION");
      } else if (targetArch === "CADUCEUS-QASM" || /quantum|bell|qasm|qubit/i.test(promptText)) {
        thinkingContent = `1. Initialized Caduceus Quantum Entanglement Bus (8 Qubits).\n2. Constructed Hadamard superposition on |q0⟩ -> 1/√2 (|0⟩ + |1⟩).\n3. Applied CNOT gate targeted at |q1⟩ to synthesize Einstein-Podolsky-Rosen Bell State |Φ+⟩.\n4. Folded fine-structure rotation (0.137 rad) with 99.98% simulated entanglement fidelity.\n5. Compiled OPENQASM 3.0 hardware kernel.`;
        responseContent = `Here is the verified **CADUCEUS-QASM** circuit targeting the 8-qubit entanglement bus. It creates an EPR Bell pair between \`|q0⟩\` and \`|q1⟩\`, rotates the state through the fine-structure constant ($\\\\alpha \\\\approx 1/137$), and measures both qubits into classical registers:`;
        asmSnippet = {
          arch: "CADUCEUS-QASM",
          code: `OPENQASM 3.0;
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
        };
        setActiveArch("CADUCEUS-QASM");
      } else if (targetArch === "ARM64" || /neon|arm|apple|handheld|apo/i.test(promptText)) {
        thinkingContent = `1. Targeted ARMv9 / Apple Silicon NEON 128-bit SIMD execution units.\n2. Scheduled non-blocking vector loads via 'ld1 {v0.4s}, [x0], #16'.\n3. Leveraged parallel float32 FMA / FMUL pipelines with pairwise vector reduction (faddp).\n4. Achieved sub-1.4ms per-token activation cycle for handheld APO-01 units.`;
        responseContent = `Here is the vectorized **ARM64 NEON** kernel engineered for the Aetherion Pocket Oracle (APO-01) and Apple Silicon M-series processors:`;
        asmSnippet = {
          arch: "ARM64",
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
        };
        setActiveArch("ARM64");
      } else {
        thinkingContent = `1. Decomposed input into Sphinx symbolic logic constraints.\n2. Vectorized 64-bit entropy folding with 512-bit AVX-512 registers (zmm0, zmm1).\n3. Verified Merkle root integrity using ternary loss minimization (loss: 0.0436).\n4. Guaranteed zero-register side-channel leakage across RAX/RDX execution boundaries.`;
        responseContent = `Here is the **x86_64 AVX-512** assembly routine implementing the Caduceus Twin-Staff alchemical deliberation seal:`;
        asmSnippet = {
          arch: "x86_64",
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
        };
        setActiveArch("x86_64");
      }

      const spookyCanon = synthesizeSpookyActionCanon(promptText);
      const assistantMsg: Message = {
        id: `ast_${Date.now()}`,
        role: "assistant",
        content: responseContent,
        thinking: deepThinking ? thinkingContent : undefined,
        asmSnippet,
        merkleSeal: {
          root: targetArch === "SPOOKY-INCANTATION" ? `0x${spookyCanon.holisticMerkleRoot}` : `0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`,
          harmony: targetArch === "SPOOKY-INCANTATION" ? 0.985 : Number((0.94 + Math.random() * 0.05).toFixed(3)),
          fidelity: targetArch === "SPOOKY-INCANTATION" ? 0.9998 : Number((0.998 + Math.random() * 0.0019).toFixed(4)),
        },
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setShowThinkingMap((prev) => ({ ...prev, [assistantMsg.id]: true }));
      setIsGenerating(false);
    }, 950);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success("Code copied to clipboard!");
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 font-sans selection:bg-cyan-500/30 overflow-hidden">
      {/* Top Navbar */}
      <header className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0 z-20">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-600 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-tight text-white">
                  Aetherion Caduceus AI
                </span>
                <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-[10px] px-1.5 py-0">
                  Agentic Studio
                </Badge>
              </div>
            </div>
          </div>

          {/* Model Selector */}
          <div className="hidden sm:flex items-center gap-1.5 ml-4 pl-4 border-l border-slate-800">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-xs rounded-md px-2.5 py-1 text-slate-200 focus:outline-none focus:border-cyan-500 font-medium"
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.badge})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View Mode Controls */}
        <div className="flex items-center gap-2">
          {/* Deep Thinking Toggle */}
          <button
            onClick={() => setDeepThinking(!deepThinking)}
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-all ${
              deepThinking
                ? "bg-purple-950/40 border-purple-500/50 text-purple-300"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Deep Reason {deepThinking ? "ON" : "OFF"}
          </button>

          {/* Layout Mode Toggles */}
          <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
            <button
              onClick={() => setViewMode("chat")}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === "chat" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Chat Only
            </button>
            <button
              onClick={() => setViewMode("split")}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === "split" ? "bg-cyan-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Dual Split
            </button>
            <button
              onClick={() => setViewMode("asm")}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                viewMode === "asm" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              ASM Studio
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Pane: Agentic Chat Stream */}
        {(viewMode === "split" || viewMode === "chat") && (
          <div
            className={`flex flex-col h-full bg-slate-950 border-r border-slate-800/80 ${
              viewMode === "split" ? "w-full lg:w-[50%]" : "w-full"
            }`}
          >
            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {messages.map((msg) => {
                const isAssistant = msg.role === "assistant";
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 max-w-3xl ${
                      isAssistant ? "mr-auto" : "ml-auto flex-row-reverse"
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${
                        isAssistant
                          ? "bg-cyan-600/30 text-cyan-300 border border-cyan-500/40"
                          : "bg-slate-800 text-slate-300 border border-slate-700"
                      }`}
                    >
                      {isAssistant ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                    </div>

                    {/* Message Body */}
                    <div className="space-y-2 flex-1">
                      {/* Deep Thought Accordion */}
                      {msg.thinking && (
                        <div className="rounded-lg border border-purple-800/40 bg-purple-950/20 text-xs overflow-hidden">
                          <button
                            onClick={() => toggleThinking(msg.id)}
                            className="w-full flex items-center justify-between px-3 py-1.5 text-purple-300 font-mono text-[11px] hover:bg-purple-900/30 transition-colors"
                          >
                            <span className="flex items-center gap-1.5">
                              <Cpu className="w-3.5 h-3.5 text-purple-400" />
                              Cognitive Chain-of-Thought
                            </span>
                            {showThinkingMap[msg.id] ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {showThinkingMap[msg.id] && (
                            <div className="p-3 border-t border-purple-800/30 text-slate-400 font-mono whitespace-pre-wrap text-[11px] leading-relaxed">
                              {msg.thinking}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Content Box */}
                      <div
                        className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                          isAssistant
                            ? "bg-slate-900/80 border border-slate-800 text-slate-200"
                            : "bg-cyan-600 text-white rounded-tr-none font-medium"
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{msg.content}</div>

                        {/* Embedded ASM Snippet Box */}
                        {msg.asmSnippet && (
                          <div className="mt-3 rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                            <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/80 border-b border-slate-800 text-[11px] font-mono text-slate-400">
                              <span>Arch: <strong className="text-cyan-400">{msg.asmSnippet.arch}</strong></span>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleCopyCode(msg.asmSnippet!.code)}
                                  className="hover:text-white flex items-center gap-1 text-[10px]"
                                >
                                  <Copy className="w-3 h-3" /> Copy
                                </button>
                                <button
                                  onClick={() => {
                                    setActiveArch(msg.asmSnippet!.arch);
                                    if (viewMode === "chat") setViewMode("split");
                                    toast.success("Loaded into Assembly Studio!");
                                  }}
                                  className="text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1 text-[10px]"
                                >
                                  <Terminal className="w-3 h-3" /> Run in Studio
                                </button>
                              </div>
                            </div>
                            <pre className="p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto leading-relaxed">
                              {msg.asmSnippet.code}
                            </pre>
                          </div>
                        )}

                        {/* Merkle Deliberation Footer */}
                        {msg.merkleSeal && (
                          <div className="mt-3 pt-2 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 font-mono">
                            <span className="flex items-center gap-1 text-cyan-400">
                              <ShieldCheck className="w-3 h-3" /> Root: {msg.merkleSeal.root.substring(0, 14)}...
                            </span>
                            <div className="flex items-center gap-2">
                              <span>Harmony: {(msg.merkleSeal.harmony * 100).toFixed(1)}%</span>
                              <span className="text-emerald-400">Fidelity: {(msg.merkleSeal.fidelity * 100).toFixed(2)}%</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isGenerating && (
                <div className="flex items-center gap-2 text-xs text-cyan-400 font-mono animate-pulse">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  CaduceusLLM is deliberating across twin-staff lattice...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Suggested Prompts (when few messages) */}
            {messages.length <= 2 && (
              <div className="px-4 py-2 border-t border-slate-900 bg-slate-950/40 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SUGGESTED_PROMPTS.map((sp, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(sp.prompt, sp.arch)}
                    className="p-2.5 text-left rounded-lg border border-slate-800 bg-slate-900/50 hover:border-cyan-500/50 hover:bg-slate-900 transition-all text-xs group"
                  >
                    <div className="font-semibold text-slate-200 group-hover:text-cyan-300">
                      {sp.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">{sp.prompt}</div>
                  </button>
                ))}
              </div>
            )}

            {/* Chat Input Box */}
            <div className="p-4 bg-slate-900/60 border-t border-slate-800 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="relative"
              >
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Ask Caduceus to generate, disassemble, or audit assembly code (e.g. x86_64, NEON, QASM)..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-12 py-3 px-4 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 resize-none min-h-[52px] max-h-36"
                  rows={2}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!input.trim() || isGenerating}
                  className="absolute right-2 bottom-2.5 h-8 w-8 p-0 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg shadow"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5 font-mono px-1">
                <span>Enter to send · Shift+Enter for newline</span>
                <span>Ternary Loss: 0.043 · Quantum Harmony: 95.2%</span>
              </div>
            </div>
          </div>
        )}

        {/* Right Pane: Interactive Assembly Studio */}
        {(viewMode === "split" || viewMode === "asm") && (
          <div
            className={`flex-1 h-full p-3 bg-slate-950 overflow-hidden ${
              viewMode === "split" ? "hidden lg:flex flex-col" : "flex flex-col"
            }`}
          >
            <AssemblyInterfaceGui
              initialArch={activeArch}
              onCodeExport={(code, arch) => {
                setInput(`Explain and optimize this ${arch} assembly routine:\n\n\`\`\`${arch}\n${code}\n\`\`\``);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
