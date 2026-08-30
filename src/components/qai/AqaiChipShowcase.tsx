/** Main-page AQAI dominance showcase — AI + quantum-class positioning (design claim). */
import { Link } from "react-router-dom";
import { ArrowRight, Cpu, Shield, Zap, Atom } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AqaiChipVisual } from "@/components/qai/AqaiChipVisual";
import { AQAI_AXIOMS, CAPABILITY_SCORECARD, dominationIndex } from "@/lib/qai/qaiChipset";

const DOMINANCE_PILLARS = [
  {
    icon: Shield,
    title: "AI market",
    beat: "GPUs prove FLOPs — AQAI proves inference",
    body: "Seal-native compute + Proof-of-Memory. Every agent turn can ship a third-party-verifiable receipt.",
  },
  {
    icon: Atom,
    title: "Quantum-class market",
    beat: "Annealers sample — AQAI braids + seals",
    body: "Exceptional-point logic, octonion ALU, NH skin memory — physics hierarchy GPUs cannot bolt on.",
  },
  {
    icon: Zap,
    title: "Soft→Hard wedge",
    beat: "Ship Caduceus API today; die matches the binary",
    body: "Adopters never rewrite. Soft Silicon on this origin is the control plane the silicon must become.",
  },
] as const;

export function AqaiChipShowcase() {
  const dom = dominationIndex();
  const topAxes = CAPABILITY_SCORECARD.filter((r) => r.axis !== "Dense matmul FLOPs").slice(0, 4);

  return (
    <section id="aqai-chips" className="scroll-mt-20 border-t border-primary/15 py-20">
      <div className="relative overflow-hidden rounded-sm border border-cyan-500/20 bg-black/40 px-6 py-10 sm:px-10 sm:py-14">
        {/* Chip background wash */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30 mix-blend-screen"
          style={{
            backgroundImage: "url(/chipset/aqai-chip-bg.png)",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/20 via-transparent to-background/80" aria-hidden />

        <div className="relative grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <p className="font-tech mb-3 text-[10px] tracking-[0.32em] text-cyan-300/90">
              Verified Cognition Silicon
            </p>
            <h2 className="font-saga text-2xl tracking-wider sm:text-4xl">
              AETHERION <span className="gradient-neon-text">QAI</span> chips
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Not a faster calculator — a <em className="text-foreground">different machine class</em>.
              Eight axioms no GPU, TPU, neuromorphic ASIC, or quantum annealer unifies.
              Caduceus is the control plane; Soft Silicon ships today.
            </p>

            <ul className="mt-6 space-y-2 text-xs text-muted-foreground sm:text-sm">
              {AQAI_AXIOMS.slice(0, 4).map((a) => (
                <li key={a.id} className="flex gap-2 border-l border-cyan-500/30 pl-3">
                  <span className="font-mono text-cyan-200/80">{a.id}.</span>
                  <span><strong className="text-foreground/90">{a.name}</strong> — {a.aqai}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="sm" className="font-display text-[10px] uppercase tracking-widest">
                <Link to="/chipset">
                  Explore chipset lab <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="font-display text-[10px] uppercase tracking-widest">
                <a href="/chipset/pitch-deck.html" target="_blank" rel="noreferrer">
                  Investor deck
                </a>
              </Button>
            </div>

            <p className="mt-4 font-mono text-[10px] text-amber-200/70">
              Category index +{dom.margin} vs best rival (excludes raw matmul) · design / Soft Silicon — not shipping die claim
            </p>
          </div>

          <div className="flex flex-col items-center gap-6">
            <AqaiChipVisual
              variant="hero"
              imageSrc="/chipset/aqai-chip-hero.png"
              className="max-w-sm lg:max-w-md"
            />
            <div className="grid w-full max-w-md grid-cols-2 gap-2 font-mono text-[10px]">
              {topAxes.map((r) => (
                <div key={r.axis} className="rounded-sm border border-border/40 bg-background/60 px-2 py-1.5">
                  <div className="truncate text-muted-foreground">{r.axis}</div>
                  <div className="text-amber-200">AQAI {r.aqai}/10</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative mt-12 grid gap-6 sm:grid-cols-3">
          {DOMINANCE_PILLARS.map((p) => (
            <div key={p.title} className="border-l-2 border-cyan-500/40 pl-4">
              <p.icon className="mb-2 h-4 w-4 text-cyan-300" />
              <div className="font-saga text-sm tracking-wide text-foreground">{p.title}</div>
              <div className="mt-1 text-xs font-medium text-cyan-200/90">{p.beat}</div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>

        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-4 border-t border-cyan-500/15 pt-6">
          <div className="flex items-center gap-2 text-[10px] font-tech tracking-[0.2em] text-muted-foreground">
            <Cpu className="h-3.5 w-3.5 text-primary" />
            AQAI-EDGE · AQAI-CLOUD · AQAI-SOVEREIGN
          </div>
        </div>
      </div>
    </section>
  );
}
