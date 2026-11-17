import { useState, useMemo } from "react";
import {
  QuantumAetherionVM,
  assembleQuantumSource,
  DEFAULT_QUANTUM_PROGRAM_SRC,
  cMagSq,
  type VMState,
} from "@/lib/qai/quantumAetherionVM";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Play, StepForward, RotateCcw, Cpu, ShieldCheck, Atom } from "lucide-react";

export function QuantumAssemblyStudio() {
  const [source, setSource] = useState(DEFAULT_QUANTUM_PROGRAM_SRC);
  const vm = useMemo(() => new QuantumAetherionVM(), []);
  const [vmState, setVmState] = useState<VMState>(() => vm.state);
  const [bytecode, setBytecode] = useState<number[]>(() => assembleQuantumSource(DEFAULT_QUANTUM_PROGRAM_SRC));

  const handleSourceChange = (newSrc: string) => {
    setSource(newSrc);
    try {
      const compiled = assembleQuantumSource(newSrc);
      setBytecode(compiled);
    } catch {
      /* ignore compile preview err */
    }
  };

  const handleRun = () => {
    try {
      const compiled = assembleQuantumSource(source);
      setBytecode(compiled);
      const endState = vm.run(compiled);
      setVmState({ ...endState });
    } catch (err) {
      console.error(err);
    }
  };

  const handleStep = () => {
    if (vmState.pc >= bytecode.length || vmState.halted) return;
    const instr = bytecode[vmState.pc];
    const nextState = vm.step(instr);
    setVmState({ ...nextState });
  };

  const handleReset = () => {
    vm.reset();
    setVmState({ ...vm.state });
  };

  const activeQreg = vmState.quantumRegs[0];
  const qProbabilities = activeQreg
    ? activeQreg.amplitudes.map((c) => cMagSq(c))
    : [1, 0, 0, 0];

  return (
    <div className="space-y-4 rounded-lg border border-primary/40 bg-background/80 p-5 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Atom className="h-5 w-5 text-cyan-400 animate-pulse" />
          <h3 className="font-display text-sm uppercase tracking-widest text-primary">
            Quantum Aetherion Chipset Studio · Classical Host VM
          </h3>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          <Badge variant="outline" className="border-cyan-500/50 text-cyan-300 bg-cyan-500/10">
            Soft Silicon v3.0
          </Badge>
          <Badge variant="outline" className="border-amber-500/50 text-amber-300 bg-amber-500/10">
            Cycles: {vmState.cycles}
          </Badge>
          <Badge
            variant="outline"
            className={vmState.halted ? "border-emerald-500/50 text-emerald-300" : "border-primary/50 text-primary"}
          >
            {vmState.halted ? "HALTED" : "RUNNING"}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Assembly Code Editor */}
        <div className="space-y-2 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-muted-foreground">
              Assembly Source (.qasm / .qai)
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">
              {bytecode.length} Instructions
            </span>
          </div>
          <Textarea
            value={source}
            onChange={(e) => handleSourceChange(e.target.value)}
            className="h-80 resize-none font-mono text-xs bg-black/60 border-primary/30 text-amber-100/90 leading-relaxed focus:border-cyan-400"
            spellCheck={false}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleRun} className="gap-1.5 font-mono text-xs bg-primary hover:bg-primary/90">
              <Play className="h-3.5 w-3.5" /> Run Program
            </Button>
            <Button size="sm" variant="outline" onClick={handleStep} disabled={vmState.halted} className="gap-1.5 font-mono text-xs">
              <StepForward className="h-3.5 w-3.5" /> Step Cycle
            </Button>
            <Button size="sm" variant="ghost" onClick={handleReset} className="gap-1.5 font-mono text-xs">
              <RotateCcw className="h-3.5 w-3.5" /> Reset VM
            </Button>
          </div>
        </div>

        {/* Live Quantum & Classical State Inspection */}
        <div className="space-y-4 lg:col-span-7">
          {/* Quantum State Amplitudes */}
          <div className="rounded border border-cyan-500/30 bg-black/40 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-cyan-300">
                Quantum Register q0 (Superposition & Entanglement)
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">
                Σ|c|² = {qProbabilities.reduce((a, b) => a + b, 0).toFixed(2)}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {["|00⟩", "|01⟩", "|10⟩", "|11⟩"].map((stateLabel, idx) => (
                <div key={stateLabel} className="space-y-1 rounded bg-background/40 p-2 text-center font-mono">
                  <span className="text-[11px] font-bold text-amber-200">{stateLabel}</span>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, qProbabilities[idx] * 100))}%` }}
                    />
                  </div>
                  <span className="block text-[10px] text-cyan-200/90">
                    {(qProbabilities[idx] * 100).toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Classical 64-Bit Registers */}
          <div className="rounded border border-border/50 bg-black/40 p-3 font-mono text-xs">
            <span className="mb-2 block font-semibold text-muted-foreground uppercase text-[10px]">
              Classical Scalar Registers (r0..r7)
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {vmState.classicalRegs.slice(0, 8).map((val, idx) => (
                <div key={idx} className="truncate rounded border border-border/30 bg-background/60 px-2 py-1 text-[11px]">
                  <span className="text-primary/70">r{idx}: </span>
                  <span className="text-foreground">0x{val.toString(16).slice(-6)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Execution Trace */}
          <div className="rounded border border-amber-500/30 bg-black/50 p-3">
            <span className="mb-1 block font-mono text-[10px] uppercase text-amber-200/80">
              Execution Hardware Trace & Receipts
            </span>
            <ScrollArea className="h-28">
              <div className="space-y-1 font-mono text-[11px] text-amber-100/90 leading-tight">
                {vmState.logs.slice().reverse().map((line, i) => (
                  <div key={i} className="truncate">{line}</div>
                ))}
              </div>
            </ScrollArea>
            {vmState.lastReceipt && vmState.lastReceipt !== "0".repeat(64) && (
              <div className="mt-2 flex items-center gap-1.5 border-t border-border/40 pt-2 font-mono text-[10px] text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Seal: {vmState.lastReceipt}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
