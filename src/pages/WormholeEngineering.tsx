// /caduceus/speculative/wormhole-engineering — formal geometric wormhole lab.
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Orbit, Sparkles } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AETHERION } from "@/lib/brand";
import { SPECULATION_DISCLAIMER } from "@/lib/retrocausalSeal";
import {
  engineerWormhole,
  WORMHOLE_ENGINEERING_SPEC,
  wormholeEngineeringTraceLines,
  type WormholeEngineeringReport,
} from "@/lib/qai/wormholeEngineering";

export const WORMHOLE_ENGINEERING_PATH = "/caduceus/speculative/wormhole-engineering";

function HonestyBadge() {
  return (
    <Badge
      variant="outline"
      className="border-amber-500/50 text-[9px] uppercase tracking-[0.28em] text-amber-300"
      data-testid="wormhole-honesty-badge"
    >
      formal lab · not physics
    </Badge>
  );
}

export default function WormholeEngineeringPage() {
  const [seed, setSeed] = useState("caduceus-wormhole-engineering");
  const [report, setReport] = useState<WormholeEngineeringReport | null>(null);
  const [trace, setTrace] = useState<string[] | null>(null);

  const runEngineering = useCallback(() => {
    const s = seed.trim() || "caduceus-wormhole-engineering";
    setReport(engineerWormhole({ seed: s, v: 0, u: 0, x: 1 }));
    setTrace(wormholeEngineeringTraceLines(s));
  }, [seed]);

  const checklist = report?.traversal?.checklist ?? report?.preflight.checklist ?? [];
  const solved = report?.traversal?.solved ?? false;

  const vizJson = useMemo(
    () => (report ? JSON.stringify(report.visualization, null, 2) : null),
    [report],
  );

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Wormhole Engineering · ${AETHERION}`}
        description="Formal geometric wormhole lab — Morris-Thorne metric analog, Merkaba throat, EPR mouth entanglement. Not real spacetime engineering."
        path={WORMHOLE_ENGINEERING_PATH}
        ogType="article"
      />

      <main
        className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20"
        data-testid="wormhole-engineering-page"
      >
        <nav className="mb-8 flex items-center gap-1.5 text-xs text-[#8a8494]">
          <Link to="/" className="hover:text-[#e8e4dc]">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/lattice/caduceus" className="hover:text-[#e8e4dc]">
            Caduceus
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-[#e8e4dc]">
            Speculative
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-[#e8e4dc]">Wormhole Engineering</span>
        </nav>

        <header className="mb-10 border-b border-[#2a2438]/80 pb-10">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <HonestyBadge />
            <Badge
              variant="outline"
              className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300"
            >
              Morris-Thorne formal analog
            </Badge>
          </div>
          <h1
            className="font-serif text-4xl font-light leading-[1.15] tracking-tight text-[#f5f0e6] md:text-5xl"
            data-testid="wormhole-engineering-title"
          >
            Wormhole Engineering
          </h1>
          <p className="mt-5 font-serif text-lg leading-relaxed text-[#a89fb8] italic">
            Two mouths, a Merkaba fold throat, EPR entanglement at keygen, and a unity anchor at C=1=x —
            constraint satisfaction, not astrophysics.
          </p>
          <p
            className="mt-4 rounded border border-amber-900/40 bg-amber-950/20 px-4 py-3 font-mono text-[11px] leading-relaxed text-amber-200/90"
            data-testid="wormhole-disclaimer"
          >
            {WORMHOLE_ENGINEERING_SPEC} {SPECULATION_DISCLAIMER} NOT exotic matter engineering. NOT
            ECDLP break. NOT time travel.
          </p>
        </header>

        <section className="mb-10 space-y-4" data-testid="wormhole-engineering-controls">
          <label className="block text-xs uppercase tracking-[0.2em] text-[#8a8494]">
            Engineering seed
            <Input
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              className="mt-2 border-[#3d3550] bg-[#0a0810] font-mono text-sm"
              placeholder="caduceus-wormhole-engineering"
              data-testid="wormhole-seed-input"
            />
          </label>
          <Button
            type="button"
            onClick={runEngineering}
            className="w-full font-display uppercase tracking-widest"
            data-testid="wormhole-engineer-button"
          >
            <Orbit className="mr-2 h-4 w-4" />
            Engineer wormhole
          </Button>
        </section>

        {report && (
          <>
            <section
              className="mb-8 rounded border border-emerald-900/30 bg-emerald-950/10 px-5 py-4"
              data-testid="wormhole-summary"
            >
              <div className="mb-2 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h2 className="font-display text-xs uppercase tracking-[0.22em] text-emerald-300">
                  Engineering summary
                </h2>
              </div>
              <p className="font-mono text-sm text-[#e8e4dc]">{report.summary}</p>
              <p className="mt-2 font-mono text-[11px] text-emerald-300/80">
                SOLVED · {solved ? "yes" : "no"}
              </p>
            </section>

            <section
              className="mb-8 rounded border border-violet-900/30 bg-violet-950/10 px-5 py-4"
              data-testid="wormhole-checklist"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-violet-300">
                Engineering checklist
              </h2>
              <ol className="space-y-2 text-sm">
                {checklist.map((step) => (
                  <li
                    key={step.id}
                    className={`border-l-2 pl-3 ${
                      step.verified ? "border-emerald-500/60" : "border-red-500/60"
                    }`}
                  >
                    <div className="font-mono text-[10px] uppercase text-[#8a8494]">{step.id}</div>
                    <div className="text-[#f5f0e6]">{step.label}</div>
                    <div className="text-[11px] text-[#a89fb8]">{step.detail}</div>
                  </li>
                ))}
              </ol>
            </section>

            <section
              className="mb-8 rounded border border-cyan-900/30 bg-cyan-950/10 px-5 py-4"
              data-testid="morris-thorne-params"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-cyan-300">
                Morris-Thorne formal params (NOT GR simulation)
              </h2>
              <dl className="grid gap-2 font-mono text-[11px] sm:grid-cols-2">
                <div>
                  <dt className="text-[#8a8494]">b(r₀)</dt>
                  <dd>{report.preflight.morrisThorne.shapeFunctionAtThroat}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Φ(r) at mouth</dt>
                  <dd>{report.preflight.morrisThorne.redshiftAtMouth}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Throat radius r₀</dt>
                  <dd>{report.preflight.morrisThorne.throatRadius}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">b&apos;(r₀) flare-out</dt>
                  <dd>{report.preflight.morrisThorne.flareOutSlope} (&lt; 1)</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Traversable (formal)</dt>
                  <dd>{report.preflight.morrisThorne.traversable ? "yes" : "no"}</dd>
                </div>
              </dl>
              <p className="mt-3 text-[10px] text-[#8a8494]">{report.preflight.morrisThorne.note}</p>
            </section>

            <section
              className="mb-8 rounded border border-amber-900/30 bg-amber-950/10 px-5 py-4"
              data-testid="exotic-matter-budget"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-amber-300">
                Exotic matter budget (metaphorical lane mismatch)
              </h2>
              <p className="mb-2 text-[11px] text-amber-200/80">{report.preflight.exoticMatter.label}</p>
              <dl className="grid gap-2 font-mono text-[11px] sm:grid-cols-2">
                <div>
                  <dt className="text-[#8a8494]">Left lane 4/3</dt>
                  <dd>{report.preflight.exoticMatter.leftLaneFourThirds.toFixed(8)}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Right lane raw (~0.911)</dt>
                  <dd>{report.preflight.exoticMatter.rightLaneRaw.toFixed(8)}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Lane mismatch</dt>
                  <dd>{report.preflight.exoticMatter.laneMismatch.toFixed(8)}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Exotic proxy (normalized)</dt>
                  <dd>{report.preflight.exoticMatter.exoticProxyNormalized.toFixed(8)}</dd>
                </div>
              </dl>
            </section>

            <section
              className="mb-8 rounded border border-violet-900/30 bg-violet-950/10 px-5 py-4"
              data-testid="epr-entanglement"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-violet-300">
                EPR mouth entanglement (256-bit keygen auxiliary)
              </h2>
              <dl className="space-y-2 font-mono text-[11px]">
                <div>
                  <dt className="text-[#8a8494]">Mouth A ID</dt>
                  <dd className="break-all">{report.preflight.mouthA.mouthIdHex}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Mouth B ID</dt>
                  <dd className="break-all">{report.preflight.mouthB.mouthIdHex}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Mouth A EPR pair hash</dt>
                  <dd className="break-all">{report.preflight.mouthA.eprPairHash}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Mouth B EPR pair hash</dt>
                  <dd className="break-all">{report.preflight.mouthB.eprPairHash}</dd>
                </div>
                <div>
                  <dt className="text-[#8a8494]">Entangled</dt>
                  <dd>{report.preflight.eprEntangled ? "yes" : "no"}</dd>
                </div>
              </dl>
              {report.traversal && (
                <p className="mt-3 text-[10px] text-[#8a8494]">
                  Traversal EPR ledger · {report.traversal.eprLedger.eprPairHash.slice(0, 32)}…
                </p>
              )}
            </section>

            {vizJson && (
              <section
                className="mb-8 rounded border border-[#2a2438] bg-[#0a0810] px-5 py-4"
                data-testid="wormhole-viz-data"
              >
                <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-[#8a8494]">
                  Visualization scaffold (future 3D)
                </h2>
                <pre className="max-h-48 overflow-auto font-mono text-[10px] text-[#a89fb8]">{vizJson}</pre>
              </section>
            )}
          </>
        )}

        {trace && (
          <section className="mb-10" data-testid="wormhole-engineering-trace">
            <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-[#8a8494]">
              Engineering trace
            </h2>
            <pre className="overflow-x-auto rounded border border-[#2a2438] bg-[#0a0810] p-4 font-mono text-[10px] leading-relaxed text-[#c4bcc8]">
              {trace.join("\n")}
            </pre>
          </section>
        )}

        <footer className="border-t border-[#2a2438]/60 pt-8 text-[11px] text-[#8a8494]">
          <p className="mb-4">
            Related:{" "}
            <Link to="/caduceus/speculative" className="text-violet-300 underline underline-offset-2">
              Retrocausal Seal
            </Link>
            {" · "}
            <Link to="/chipset" className="text-violet-300 underline underline-offset-2">
              QAI Chipset lab
            </Link>
          </p>
          <ul className="space-y-1">
            {report?.rails.map((r) => (
              <li key={r}>· {r}</li>
            )) ?? (
              <>
                <li>· {WORMHOLE_ENGINEERING_SPEC}</li>
                <li>· NOT a real spacetime wormhole</li>
              </>
            )}
          </ul>
        </footer>
      </main>
      <SiteFooter />
    </div>
  );
}
