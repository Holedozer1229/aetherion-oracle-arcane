// /chipset — AETHERION QAI: Caduceus-powered paradigm chipset lab.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Cpu, Play, ArrowRight, Crown } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AQAI_AXIOMS,
  AQAI_OPCODES,
  AQAI_PARTS,
  MARKET_DOMINANCE,
  SAMPLE_PROGRAM,
  braid,
  decodeInstr,
  epScan,
  pomStep,
  sealDigest,
  skinLocalize,
} from "@/lib/qai/qaiChipset";

type LabFocus =
  | "paradigm"
  | "market"
  | "family"
  | "isa"
  | "asm"
  | "skin"
  | "ep"
  | "seal"
  | "pom"
  | "bios";

const RUNS: { id: LabFocus; label: string; hint: string }[] = [
  { id: "paradigm", label: "Run 7 axioms", hint: "Why AQAI wins the class" },
  { id: "market", label: "Run market kill-map", hint: "GPU · TPU · neuro · annealer" },
  { id: "family", label: "Run chipset family", hint: "CORE-Ω · SKIN · EPX · IOC" },
  { id: "isa", label: "Run paradigm ISA", hint: "OCT · SKIN · EP · PoM · SEAL" },
  { id: "asm", label: "Run boot.asm decode", hint: "Full paradigm program" },
  { id: "skin", label: "Run skin memory", hint: "Hatano–Nelson edge pile-up" },
  { id: "ep", label: "Run EP scan", hint: "PT unbroken → broken" },
  { id: "seal", label: "Run seal digest", hint: "Instruction-granularity proof" },
  { id: "pom", label: "Run Proof-of-Memory", hint: "Retention as compute cost" },
  { id: "bios", label: "Run BIOS map", hint: "Caduceus POST · phase lock" },
];

export default function QaiChipset() {
  const [focus, setFocus] = useState<LabFocus | null>("paradigm");
  const [trace, setTrace] = useState<string[]>([]);
  const [skin, setSkin] = useState<number[] | null>(null);

  const program = useMemo(
    () => SAMPLE_PROGRAM.map((s) => ({ label: s.label, word: s.word(), dec: decodeInstr(s.word()) })),
    [],
  );

  const run = async (id: LabFocus) => {
    setFocus(id);
    setSkin(null);
    if (id === "asm") {
      setTrace(
        program.map(
          (p) =>
            `0x${p.word.toString(16).padStart(8, "0")}  ${p.dec.mnem.padEnd(12)} rd=r${p.dec.rd} rs1=r${p.dec.rs1} rs2=r${p.dec.rs2}`,
        ),
      );
      return;
    }
    if (id === "skin") {
      const prof = skinLocalize(24, 1.5, 0.5);
      setSkin(prof);
      setTrace([
        "CAD.SKIN — Hatano–Nelson OBC localization (t_R=1.5, t_L=0.5)",
        `edge mass @ site 23: ${(prof[23] * 100).toFixed(1)}%`,
        "Topology predicts hierarchy — no associative cache tax.",
      ]);
      return;
    }
    if (id === "ep") {
      const lines: string[] = ["CAD.EP — PT dimer scan κ=1.0"];
      for (let g = 0; g <= 20; g++) {
        const gamma = g / 10;
        const s = epScan(gamma, 1);
        lines.push(
          `γ=${gamma.toFixed(1)}  ${s.ptBroken ? "PT-BROKEN" : "PT-unbroken"}  E+=${s.ePlus.re.toFixed(3)}+${s.ePlus.im.toFixed(3)}i${s.atEp ? "  ★ EP" : ""}`,
        );
      }
      setTrace(lines);
      return;
    }
    if (id === "seal") {
      const words = program.map((p) => p.word.toString(16)).join(":");
      const dig = await sealDigest(`aqai-paradigm:${words}`);
      const b = braid(BigInt("0xcafebab000000001"), BigInt("0xdeadbeef00000002"));
      setTrace([
        "CAD.SEAL — pipeline commitment of boot program",
        `braid probe = 0x${b.toString(16)}`,
        `sha-256     = ${dig}`,
        "GPU cannot emit this. AQAI does — by axiom 1.",
      ]);
      return;
    }
    if (id === "pom") {
      let s = BigInt("0xAETHER10N0000033");
      const lines = ["CAD.POM — Proof-of-Memory epoch walk"];
      for (let e = 0; e < 8; e++) {
        s = pomStep(s, e);
        lines.push(`epoch ${e}  memorial=${s.toString(16).padStart(16, "0")}`);
      }
      setTrace(lines);
      return;
    }
    setTrace([]);
  };

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground mode="lite" />
      <PageHead
        title="AETHERION QAI Chipset — Caduceus Dominates the Class"
        description="Paradigm-shifting AQAI chipset powered by Caduceus: seal-native compute, twin-pipe cognition, skin memory, EP logic, Proof-of-Memory, octonion ALU. Design lab — not a fabricated-die claim."
        path="/chipset"
      />

      <main className="relative z-10 mx-auto max-w-4xl px-4 py-10 sm:py-16">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Aetherion</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">QAI chipset</span>
        </nav>

        <header className="mb-8 text-center">
          <Badge variant="outline" className="mb-3 border-amber-400/50 text-amber-200">
            <Crown className="mr-1 h-3 w-3" /> Caduceus-powered · class-defining · design
          </Badge>
          <h1 className="font-display text-3xl uppercase tracking-widest sm:text-5xl">
            AETHERION <span className="gradient-neon-text">QAI</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Not a faster calculator — a <em className="text-foreground">different machine class</em>.
            Seven axioms no shipping accelerator unifies. Caduceus is the control plane.
          </p>
        </header>

        <div className="mb-8 grid gap-2 sm:grid-cols-2">
          {RUNS.map((r) => (
            <Button
              key={r.id}
              type="button"
              variant={focus === r.id ? "default" : "outline"}
              className="h-auto flex-col items-start gap-0.5 px-4 py-3 text-left font-display"
              onClick={() => void run(r.id)}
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

        {focus === "paradigm" && (
          <section className="mb-8 space-y-3 border border-amber-500/30 bg-background/50 p-4">
            <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-widest text-amber-200">
              <Cpu className="h-4 w-4" /> Seven axioms
            </h2>
            <ol className="space-y-3">
              {AQAI_AXIOMS.map((a) => (
                <li key={a.id} className="border-l-2 border-amber-500/40 pl-3 text-sm">
                  <div className="font-saga text-foreground">{a.id}. {a.name}</div>
                  <div className="text-xs text-muted-foreground">Today: {a.vs}</div>
                  <div className="text-xs text-cyan-200/90">AQAI: {a.aqai}</div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {focus === "market" && (
          <section className="mb-8 space-y-3 border border-primary/30 bg-background/50 p-4">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">Market kill-map</h2>
            <ul className="space-y-2 text-sm">
              {MARKET_DOMINANCE.map((m) => (
                <li key={m.rival} className="flex flex-col gap-0.5 border-l-2 border-primary/40 pl-3 sm:flex-row sm:gap-3">
                  <span className="w-36 shrink-0 font-mono text-xs text-primary">{m.rival}</span>
                  <span className="text-muted-foreground">{m.kill}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-muted-foreground">
              Architectural unity is the moat — not a single FLOPs chart. Design claim; silicon is the roadmap.
            </p>
          </section>
        )}

        {focus === "family" && (
          <section className="mb-8 space-y-3 border border-primary/25 bg-background/40 p-4">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">Chipset family</h2>
            <ul className="space-y-2 text-sm">
              {AQAI_PARTS.map((p) => (
                <li key={p.id} className="border-l-2 border-primary/40 pl-3">
                  <div className="font-mono text-xs text-primary">{p.id}</div>
                  <div className="font-saga">{p.role}</div>
                  <div className="text-xs text-muted-foreground">{p.bind} · {p.market}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {focus === "isa" && (
          <section className="mb-8 space-y-3 border border-primary/25 bg-background/40 p-4">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">Paradigm ISA</h2>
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

        {focus === "bios" && (
          <section className="mb-8 space-y-2 border border-primary/25 bg-background/40 p-4 text-sm text-muted-foreground">
            <h2 className="font-display text-sm uppercase tracking-widest text-primary">BIOS / POST</h2>
            <p>Reset → braid self-test → phoneme POST → skin localize → EP lock check → Seal IOC → kernel @ <code className="text-foreground">0x00010000</code>.</p>
            <p>POST: <code className="text-foreground">0x33</code> SQMT · <code className="text-foreground">0xC0</code> Seal · <code className="text-foreground">0xE1</code> EP · <code className="text-foreground">0xFF</code> ready.</p>
          </section>
        )}

        {skin && (
          <div className="mb-4 flex h-16 items-end gap-0.5 border border-amber-500/20 bg-black/40 px-2 py-2">
            {skin.map((v, i) => (
              <div
                key={i}
                className="flex-1 bg-gradient-to-t from-amber-600/80 to-cyan-400/80"
                style={{ height: `${Math.max(4, v * 100)}%` }}
                title={`site ${i}: ${(v * 100).toFixed(1)}%`}
              />
            ))}
          </div>
        )}

        {trace.length > 0 && (
          <section className="mb-8 max-h-80 overflow-auto border border-amber-500/30 bg-black/50 p-4 font-mono text-[11px] leading-relaxed text-amber-100/90">
            {trace.map((line) => (
              <div key={line}>{line}</div>
            ))}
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
