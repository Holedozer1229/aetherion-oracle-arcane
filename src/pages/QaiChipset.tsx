// /chipset — AETHERION Quantum A.I. chipset design lab (Caduceus-powered ISA).
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Cpu, Play, ArrowRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AQAI_OPCODES,
  AQAI_PARTS,
  SAMPLE_PROGRAM,
  braid,
  decodeInstr,
} from "@/lib/qai/qaiChipset";

type LabFocus = "family" | "isa" | "asm" | "bios" | "rtl";

const RUNS: { id: LabFocus; label: string; hint: string }[] = [
  { id: "family", label: "Run chipset family", hint: "CORE · NPU · IOC · BIOS" },
  { id: "isa", label: "Run ISA table", hint: "Caduceus opcodes" },
  { id: "asm", label: "Run sample asm", hint: "Decode boot.asm words" },
  { id: "bios", label: "Run BIOS map", hint: "Reset · POST · phases" },
  { id: "rtl", label: "Run RTL braid", hint: "Software caduceus_alu" },
];

export default function QaiChipset() {
  const [focus, setFocus] = useState<LabFocus | null>(null);
  const [trace, setTrace] = useState<string[]>([]);

  const program = useMemo(
    () => SAMPLE_PROGRAM.map((s) => ({ label: s.label, word: s.word(), dec: decodeInstr(s.word()) })),
    [],
  );

  const runAsm = () => {
    setFocus("asm");
    setTrace(
      program.map(
        (p) =>
          `0x${p.word.toString(16).padStart(8, "0")}  ${p.dec.mnem}  rd=r${p.dec.rd} rs1=r${p.dec.rs1} rs2=r${p.dec.rs2}`,
      ),
    );
  };

  const runRtl = () => {
    setFocus("rtl");
    const out = braid(BigInt("0xcafebab000000001"), BigInt("0xdeadbeef00000002"));
    setTrace([
      "caduceus_alu braid stub:",
      "  sphinx = 0xcafebab000000001",
      "  anubis = 0xdeadbeef00000002",
      `  braid  = 0x${out.toString(16)}`,
    ]);
  };

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground mode="lite" />
      <PageHead
        title="AETHERION Quantum A.I. Chipset — AQAI Design Lab"
        description="Design package for Caduceus-powered AQAI cores: ISA, assembly, BIOS, RTL, and layout intent. Simulation and architecture — not a fabricated die claim."
        path="/chipset"
      />

      <main className="relative z-10 mx-auto max-w-4xl px-4 py-10 sm:py-16">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Aetherion</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">QAI chipset</span>
        </nav>

        <header className="mb-8 text-center">
          <Badge variant="outline" className="mb-3 border-cyan-400/40 text-cyan-200">
            <Cpu className="mr-1 h-3 w-3" /> Design · Caduceus-powered · not tape-out
          </Badge>
          <h1 className="font-display text-3xl uppercase tracking-widest sm:text-5xl">
            AETHERION <span className="gradient-neon-text">QAI Chipset</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground">
            Processor family, ISA, assembly, BIOS, and RTL stubs for a twin-serpent quantum-AI
            chipset whose control plane is the Caduceus engine. Explore below — sources live in{" "}
            <code className="text-foreground/80">hardware/aetherion-qai/</code>.
          </p>
        </header>

        <div className="mb-8 grid gap-2 sm:grid-cols-2">
          {RUNS.map((r) => (
            <Button
              key={r.id}
              type="button"
              variant={focus === r.id ? "default" : "outline"}
              className="h-auto flex-col items-start gap-0.5 px-4 py-3 text-left font-display"
              onClick={() => {
                if (r.id === "asm") runAsm();
                else if (r.id === "rtl") runRtl();
                else {
                  setFocus(r.id);
                  setTrace([]);
                }
              }}
            >
              <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest">
                <Play className="h-3.5 w-3.5" />
                {r.label}
              </span>
              <span className="text-[10px] font-mono font-normal normal-case tracking-normal text-muted-foreground">
                {r.hint}
              </span>
            </Button>
          ))}
        </div>

        {focus === "family" && (
          <section className="mb-8 space-y-3 border border-primary/25 bg-background/40 p-4">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">Chipset family</h2>
            <ul className="space-y-2 text-sm">
              {AQAI_PARTS.map((p) => (
                <li key={p.id} className="border-l-2 border-primary/40 pl-3">
                  <div className="font-mono text-xs text-primary">{p.id}</div>
                  <div className="font-saga">{p.role}</div>
                  <div className="text-xs text-muted-foreground">{p.bind}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {focus === "isa" && (
          <section className="mb-8 space-y-3 border border-primary/25 bg-background/40 p-4">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">Caduceus opcodes</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {AQAI_OPCODES.map((o) => (
                <div key={o.mnem} className="rounded-sm border border-border/50 px-3 py-2">
                  <div className="font-mono text-xs text-cyan-200">{o.mnem}</div>
                  <div className="text-[11px] text-muted-foreground">{o.hint}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {(focus === "asm" || focus === "rtl") && trace.length > 0 && (
          <section className="mb-8 border border-amber-500/30 bg-black/50 p-4 font-mono text-[11px] leading-relaxed text-amber-100/90">
            {trace.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </section>
        )}

        {focus === "bios" && (
          <section className="mb-8 space-y-2 border border-primary/25 bg-background/40 p-4 text-sm text-muted-foreground">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">BIOS / POST</h2>
            <p>Reset → braid self-test → phoneme POST → Seal IOC clear → kernel @ <code className="text-foreground">0x00010000</code>.</p>
            <p>POST codes: <code className="text-foreground">0x01</code> ROM · <code className="text-foreground">0x33</code> SQMT · <code className="text-foreground">0xC0</code> Seal · <code className="text-foreground">0xFF</code> ready.</p>
            <p className="text-xs">Sources: <code className="text-foreground">hardware/aetherion-qai/bios/</code></p>
          </section>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/tarot">
              Caduceus tarot <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/lattice/caduceus">Quantum Caduceus</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/lattice/nh">NH lattice</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
