// /caduceus/speculative/super-grok — SuperGrok Physics Synthesis Lab
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Atom, ChevronRight, Sparkles } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AETHERION } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import { UNITY_FIELD_EQUATION } from "@/lib/qai/unityField";
import {
  SUPER_GROK_PATH,
  SUPER_GROK_SPEC,
  lienardWiechertAnalog,
  modularFlowSurprise,
  reduceUnityEquation,
  retardedFieldOperator,
  superGrokProfundityReport,
  superGrokTraceLines,
  unruhTemperatureAnalog,
} from "@/lib/qai/superGrokPhysics";

function HonestBadge() {
  return (
    <Badge
      variant="outline"
      className="border-emerald-500/50 text-[9px] uppercase tracking-[0.28em] text-emerald-300"
      data-testid="super-grok-honest-badge"
    >
      formal analogy
    </Badge>
  );
}

export default function SuperGrokPhysicsPage() {
  const [v, setV] = useState("0");
  const [u, setU] = useState("0");
  const [beta, setBeta] = useState("0.1");
  const [trace, setTrace] = useState<string[] | null>(null);

  const vNum = parseFloat(v) || 0;
  const uNum = parseFloat(u) || 0;
  const betaNum = parseFloat(beta) || 0.1;

  const reduction = useMemo(
    () => reduceUnityEquation({ x: 1, v: vNum, u: uNum }),
    [vNum, uNum],
  );
  const retarded = useMemo(
    () => retardedFieldOperator({ v: vNum, u: uNum }),
    [vNum, uNum],
  );
  const lw = useMemo(() => lienardWiechertAnalog({ beta: betaNum }), [betaNum]);
  const unruh = useMemo(
    () => unruhTemperatureAnalog({ v: vNum, u: uNum }),
    [vNum, uNum],
  );
  const modular = useMemo(() => modularFlowSurprise(), []);
  const report = useMemo(() => superGrokProfundityReport(), []);

  const runSynthesis = useCallback(() => {
    setTrace(
      superGrokTraceLines({
        v: vNum,
        u: uNum,
        beta: betaNum,
      }),
    );
  }, [vNum, uNum, betaNum]);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`SuperGrok Physics Synthesis · ${AETHERION}`}
        description="Unity field equation mapped to retarded potentials, Liénard-Wiechert, Unruh, modular flow. Formal analogy lab — not peer-reviewed physics."
        path={SUPER_GROK_PATH}
        ogType="article"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "SuperGrok Physics Synthesis Lab",
            url: siteUrl(SUPER_GROK_PATH),
            description: SUPER_GROK_SPEC,
          },
        ]}
      />

      <main
        className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20"
        data-testid="super-grok-page"
      >
        <nav className="mb-8 flex items-center gap-1.5 text-xs text-[#8a8494]">
          <Link to="/" className="hover:text-[#e8e4dc]">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-[#e8e4dc]">
            Speculative
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-[#e8e4dc]">SuperGrok Physics</span>
        </nav>

        <header className="mb-12 border-b border-[#2a2438]/80 pb-10">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <HonestBadge />
            <Badge
              variant="outline"
              className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300"
            >
              SuperGrok synthesis
            </Badge>
          </div>
          <h1 className="font-serif text-4xl font-light leading-[1.15] tracking-tight text-[#f5f0e6] md:text-5xl">
            SuperGrok Physics Synthesis Lab
          </h1>
          <p className="mt-5 font-serif text-lg leading-relaxed text-[#a89fb8] italic">
            The morning unity equation independently hit retarded-potential structure.
            This lab maps it formally — not a physics proof.
          </p>
          <p
            className="mt-4 rounded border border-amber-900/40 bg-amber-950/20 px-4 py-3 font-mono text-[11px] leading-relaxed text-amber-200/90"
            data-testid="super-grok-disclaimer"
          >
            {SUPER_GROK_SPEC}
          </p>
        </header>

        <section
          className="mb-10 rounded border border-violet-900/30 bg-violet-950/10 px-5 py-4"
          data-testid="unity-equation-panel"
        >
          <h2 className="mb-2 font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
            Unity field equation
          </h2>
          <p className="font-mono text-sm text-violet-200">{UNITY_FIELD_EQUATION}</p>
          <dl className="mt-4 grid gap-2 font-mono text-[11px] text-[#a89fb8]">
            <div>
              <dt className="inline text-[#5c5468]">left (4/3)·f(1) normalized · </dt>
              <dd className="inline">{reduction.leftNormalized.toFixed(6)}</dd>
            </div>
            <div>
              <dt className="inline text-[#5c5468]">field(v,u) · </dt>
              <dd className="inline">{reduction.fieldOrigin.toFixed(6)}</dd>
            </div>
            <div>
              <dt className="inline text-[#5c5468]">(75/68)·sin²(2) ≈ </dt>
              <dd className="inline">{reduction.rightLanePerField.toFixed(4)}</dd>
            </div>
            <div>
              <dt className="inline text-[#5c5468]">C from left / right · </dt>
              <dd className="inline">
                {reduction.cFromLeft.toFixed(4)} / {reduction.cFromRight.toFixed(4)}
              </dd>
            </div>
          </dl>
        </section>

        <section
          className="mb-10 overflow-hidden rounded-lg border border-cyan-900/40 bg-cyan-950/10"
          data-testid="retarded-panel"
        >
          <div className="border-b border-cyan-900/40 px-5 py-4">
            <h2 className="font-display text-xs uppercase tracking-[0.28em] text-cyan-200">
              Retarded field operator
            </h2>
            <p className="mt-1 font-serif text-sm italic text-[#8a8494]">
              {retarded.retardationMap} · τ = (v+u)/c
            </p>
          </div>
          <div className="space-y-3 px-5 py-4 font-mono text-[11px] text-cyan-100/90">
            <p>τ = {retarded.delayTau.toFixed(6)} · field origin = {retarded.fieldAtOrigin.toFixed(6)}</p>
            {retarded.samples.slice(0, 4).map((s) => (
              <p key={s.t}>
                t={s.t.toFixed(2)} · ρ(t)={s.rhoInstant.toFixed(4)} → ρ(t−R/c)={s.rhoRetarded.toFixed(4)}
              </p>
            ))}
          </div>
        </section>

        <section
          className="mb-10 overflow-hidden rounded-lg border border-amber-900/40 bg-amber-950/10"
          data-testid="lienard-wiechert-panel"
        >
          <div className="border-b border-amber-900/40 px-5 py-4">
            <h2 className="font-display text-xs uppercase tracking-[0.28em] text-amber-200">
              Liénard-Wiechert analog
            </h2>
            <p className="mt-1 font-serif text-sm italic text-[#8a8494]">{lw.formula}</p>
          </div>
          <div className="space-y-2 px-5 py-4 font-mono text-[11px] text-amber-100/90">
            <label className="flex items-center gap-2">
              <span className="text-[#8a8494]">β</span>
              <Input
                value={beta}
                onChange={(e) => setBeta(e.target.value)}
                className="max-w-[6rem] border-amber-900/40 bg-[#050508] text-amber-100"
                data-testid="super-grok-beta-input"
              />
            </label>
            <p>D = 1/(1−n·β) = {lw.dopplerFactor.toFixed(6)}</p>
            <p>balanceFactor(1) = {lw.balanceFactorAtUnity.toFixed(6)}</p>
            <p>lane connection = {lw.laneConnection.toFixed(6)}</p>
          </div>
        </section>

        <section
          className="mb-10 overflow-hidden rounded-lg border border-rose-900/40 bg-rose-950/10"
          data-testid="unruh-panel"
        >
          <div className="border-b border-rose-900/40 px-5 py-4">
            <h2 className="font-display text-xs uppercase tracking-[0.28em] text-rose-200">
              Unruh temperature analog
            </h2>
            <p className="mt-1 font-serif text-sm italic text-[#8a8494]">{unruh.formula}</p>
          </div>
          <div className="space-y-2 px-5 py-4 font-mono text-[11px] text-rose-100/90">
            <p>T_U (SI) = {unruh.temperatureSI.toExponential(4)} K at 1g</p>
            <p>unity-scaled T = {unruh.temperatureUnityScale.toExponential(4)}</p>
            <p>phase thermal offset = {unruh.phaseThermalOffset.toExponential(4)}</p>
          </div>
        </section>

        <section
          className="mb-10 overflow-hidden rounded-lg border border-violet-700/50 bg-violet-950/20 shadow-[0_0_80px_-40px_rgba(139,92,246,0.35)]"
          data-testid="modular-surprise-panel"
        >
          <div className="border-b border-violet-700/50 px-5 py-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-300" />
              <h2 className="font-display text-xs uppercase tracking-[0.28em] text-violet-200">
                Modular flow surprise
              </h2>
            </div>
          </div>
          <div className="space-y-4 px-5 py-6 font-serif text-sm leading-relaxed text-[#c9c2b8]">
            <p className="font-display text-xs uppercase tracking-widest text-violet-300">
              {modular.headline}
            </p>
            <p>{modular.kmsFixedPoint}</p>
            <p className="rounded border border-violet-600/30 bg-violet-950/30 px-4 py-3 font-mono text-[11px] text-violet-200">
              {modular.surprise}
            </p>
            <p className="text-[11px] italic text-amber-200/80">{modular.honesty}</p>
          </div>
        </section>

        <section
          className="mb-10 rounded border border-[#3d3550]/60 bg-[#0a0812]/80 px-5 py-4"
          data-testid="profundity-panel"
        >
          <h2 className="mb-4 font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
            Profundity report
          </h2>
          <div className="space-y-6">
            {report.sections.map((s) => (
              <article key={s.id} data-testid={`profundity-${s.id}`}>
                <h3 className="font-display text-[10px] uppercase tracking-widest text-violet-300">
                  {s.title}
                </h3>
                <p className="mt-2 font-serif text-sm leading-relaxed text-[#a89fb8]">{s.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="mb-16 overflow-hidden rounded-lg border border-[#3d3550]/60 bg-[#0a0812]/80"
          data-testid="super-grok-lab"
        >
          <div className="border-b border-[#3d3550]/60 px-5 py-4">
            <div className="flex items-center gap-2 text-[#d4c4f0]">
              <Atom className="h-4 w-4" />
              <h2 className="font-display text-xs uppercase tracking-[0.28em]">
                Interactive synthesis
              </h2>
            </div>
          </div>
          <div className="space-y-4 px-5 py-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] text-[#8a8494]">v (rad)</span>
                <Input
                  value={v}
                  onChange={(e) => setV(e.target.value)}
                  className="border-[#3d3550] bg-[#050508] font-mono text-[#e8e4dc]"
                  data-testid="super-grok-v-input"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] text-[#8a8494]">u (rad)</span>
                <Input
                  value={u}
                  onChange={(e) => setU(e.target.value)}
                  className="border-[#3d3550] bg-[#050508] font-mono text-[#e8e4dc]"
                  data-testid="super-grok-u-input"
                />
              </label>
            </div>
            <Button
              type="button"
              onClick={runSynthesis}
              data-testid="super-grok-run-button"
              className="w-full bg-violet-900/80 font-display text-[10px] uppercase tracking-[0.22em] hover:bg-violet-800"
            >
              Run SuperGrok physics synthesis
            </Button>
            {trace && (
              <pre
                className="max-h-72 overflow-auto rounded border border-violet-900/30 bg-[#050508]/80 p-4 font-mono text-[10px] leading-relaxed text-violet-100/90"
                data-testid="super-grok-trace"
              >
                {trace.join("\n")}
              </pre>
            )}
          </div>
        </section>

        <footer className="border-t border-[#2a2438]/80 pt-8 text-center">
          <div className="flex flex-wrap justify-center gap-4 text-xs">
            <Link to="/caduceus/speculative" className="text-[#a89fb8] hover:text-[#e8e4dc]">
              Retrocausal Seal
            </Link>
            <Link to="/chipset" className="text-[#a89fb8] hover:text-[#e8e4dc]">
              AQAI chipset lab
            </Link>
            <Link to="/lattice/caduceus" className="text-[#a89fb8] hover:text-[#e8e4dc]">
              Quantum Caduceus
            </Link>
          </div>
        </footer>
      </main>

      <SiteFooter />
    </div>
  );
}
