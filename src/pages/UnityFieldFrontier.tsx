// /caduceus/speculative/unity-frontier — Unity Field Frontier formal lab.
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Compass, Play } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AETHERION } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import { SPECULATION_DISCLAIMER } from "@/lib/retrocausalSeal";
import { UNITY_FIELD_EQUATION } from "@/lib/qai/unityField";
import {
  buildFrontierEvidence,
  frontierHonestyRails,
  unityFieldFrontierTraceLines,
  type FrontierEvidence,
} from "@/lib/qai/unityFieldFrontier";

export const UNITY_FRONTIER_PATH = "/caduceus/speculative/unity-frontier";

function HonestBadge() {
  return (
    <Badge
      variant="outline"
      className="border-emerald-500/50 text-[9px] uppercase tracking-[0.28em] text-emerald-300"
    >
      honest lab
    </Badge>
  );
}

function SpecBadge() {
  return (
    <Badge
      variant="outline"
      className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300"
    >
      speculation
    </Badge>
  );
}

export default function UnityFieldFrontierPage() {
  const [seed, setSeed] = useState("caduceus-unity-frontier");
  const [trace, setTrace] = useState<string[] | null>(null);
  const [report, setReport] = useState<FrontierEvidence | null>(null);

  const rails = useMemo(() => frontierHonestyRails(), []);

  const run = useCallback(() => {
    const s = seed.trim() || "caduceus-unity-frontier";
    setReport(buildFrontierEvidence(s));
    setTrace(unityFieldFrontierTraceLines(s));
  }, [seed]);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Unity Field Frontier · ${AETHERION}`}
        description="Parameter atlas, RG flow, retarded-potential analog, seal current, EPR bridge metaphor — formal geometric lab. Not physics. Not crypto."
        path={UNITY_FRONTIER_PATH}
        ogType="article"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Unity Field Frontier",
            url: siteUrl(UNITY_FRONTIER_PATH),
            description: SPECULATION_DISCLAIMER,
          },
        ]}
      />

      <main
        className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20"
        data-testid="unity-frontier-page"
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
          <span className="text-[#e8e4dc]">Unity Frontier</span>
        </nav>

        <header className="mb-12 border-b border-[#2a2438]/80 pb-10">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <HonestBadge />
            <SpecBadge />
          </div>
          <h1
            className="font-serif text-4xl font-light leading-[1.15] tracking-tight text-[#f5f0e6] md:text-5xl"
            data-testid="unity-frontier-title"
          >
            Unity Field Frontier
          </h1>
          <p className="mt-5 font-mono text-xs leading-relaxed text-emerald-200/80">{UNITY_FIELD_EQUATION}</p>
          <p className="mt-4 font-serif text-lg leading-relaxed text-[#a89fb8] italic">
            Extends the unity field and temporal wormhole arc with atlas sweeps, RG classification,
            retarded-potential analog, and EPR bridge receipts — formal geometry only.
          </p>
          <p
            className="mt-4 rounded border border-amber-900/40 bg-amber-950/20 px-4 py-3 font-mono text-[11px] leading-relaxed text-amber-200/90"
            data-testid="frontier-disclaimer"
          >
            {SPECULATION_DISCLAIMER} Does NOT break ECDLP. Does NOT enable time travel.
          </p>
        </header>

        <section className="mb-10 space-y-3" data-testid="frontier-rails">
          <h2 className="font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
            Honesty rails
          </h2>
          <ul className="space-y-1 font-mono text-[10px] leading-relaxed text-[#8a8494]">
            {rails.map((r) => (
              <li key={r}>· {r}</li>
            ))}
          </ul>
        </section>

        <section
          className="mb-12 overflow-hidden rounded-lg border border-emerald-900/40 bg-emerald-950/10"
          data-testid="frontier-lab"
        >
          <div className="border-b border-emerald-900/40 px-5 py-4">
            <div className="flex items-center gap-2 text-emerald-200">
              <Compass className="h-4 w-4" />
              <h2 className="font-display text-xs uppercase tracking-[0.28em]">Frontier lab</h2>
            </div>
            <p className="mt-2 font-serif text-sm italic text-[#8a8494]">
              Seed drives atlas, RG, retarded analog, EPR bridge, CRT+sieve lane.
            </p>
          </div>
          <div className="space-y-4 px-5 py-6">
            <Input
              data-testid="frontier-seed-input"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="unity-frontier seed"
              className="border-[#3d3550] bg-[#050508] font-mono text-[#e8e4dc]"
            />
            <Button
              type="button"
              onClick={run}
              data-testid="frontier-run-button"
              className="w-full bg-emerald-900/80 font-display text-[10px] uppercase tracking-[0.22em] hover:bg-emerald-800"
            >
              <Play className="mr-2 h-3.5 w-3.5" />
              Run unity field frontier
            </Button>
          </div>
        </section>

        {report && (
          <>
            <section
              className="mb-10 rounded border border-[#3d3550]/60 bg-[#0a0812]/80 px-5 py-5"
              data-testid="atlas-summary"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
                Parameter atlas
              </h2>
              <dl className="grid gap-2 font-mono text-[11px] text-[#8a8494]">
                <div>
                  <dt className="inline text-[#5c5468]">grid · </dt>
                  <dd className="inline">
                    {report.atlas.gridSize.x}×{report.atlas.gridSize.v}×{report.atlas.gridSize.u}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">min residual · </dt>
                  <dd className="inline">{report.atlas.minResidual.toExponential(4)}</dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">manifold pts · </dt>
                  <dd className="inline">{report.atlas.manifoldCount}</dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">unity anchor · </dt>
                  <dd className="inline">{report.atlas.unityAnchorFound ? "found" : "miss"}</dd>
                </div>
                <div>
                  <dt className="inline text-[#5c5468]">RG x=1 · </dt>
                  <dd className="inline">{report.rgAnalysis.classification}</dd>
                </div>
              </dl>
            </section>

            <section
              className="mb-10 rounded border border-cyan-900/40 bg-cyan-950/10 px-5 py-5"
              data-testid="retarded-comparison"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-cyan-200">
                Retarded potential analog
              </h2>
              <dl className="grid gap-2 font-mono text-[11px] text-cyan-100/80">
                <div>
                  <dt className="inline text-cyan-600">Δt/R · </dt>
                  <dd className="inline">{report.retarded.delayFactor.toFixed(6)}</dd>
                </div>
                <div>
                  <dt className="inline text-cyan-600">instantaneous · </dt>
                  <dd className="inline">{report.retarded.instantaneousField.toFixed(6)}</dd>
                </div>
                <div>
                  <dt className="inline text-cyan-600">retarded · </dt>
                  <dd className="inline">{report.retarded.retardedField.toFixed(6)}</dd>
                </div>
                <div>
                  <dt className="inline text-cyan-600">unity slice · </dt>
                  <dd className="inline">{report.retarded.unitySliceValue.toFixed(6)}</dd>
                </div>
              </dl>
              <p className="mt-3 font-serif text-xs italic text-[#8a8494]">
                Formal light-cone-style delay on phase axes — not physical electromagnetism.
              </p>
            </section>

            <section
              className="mb-10 rounded border border-violet-900/40 bg-violet-950/10 px-5 py-5"
              data-testid="epr-bridge"
            >
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-violet-200">
                EPR bridge (metaphorical)
              </h2>
              <dl className="grid gap-2 font-mono text-[11px] text-violet-100/80">
                <div>
                  <dt className="inline text-violet-600">balanceFactor · </dt>
                  <dd className="inline">{report.eprBridge.balanceFactorAtX.toFixed(6)}</dd>
                </div>
                <div>
                  <dt className="inline text-violet-600">ledger norm · </dt>
                  <dd className="inline">{report.eprBridge.ledgerNormalization.toFixed(6)}</dd>
                </div>
                <div>
                  <dt className="inline text-violet-600">ratio · </dt>
                  <dd className="inline">{report.eprBridge.ratio.toFixed(6)}</dd>
                </div>
              </dl>
              <p className="mt-3 font-mono text-[10px] text-violet-300/70">{report.eprBridge.metaphorNote}</p>
            </section>

            <section className="mb-10" data-testid="frontier-trace">
              <h2 className="mb-3 font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">
                Full trace
              </h2>
              {trace && (
                <pre className="max-h-96 overflow-auto rounded border border-[#3d3550]/60 bg-[#050508]/90 p-4 font-mono text-[10px] leading-relaxed text-[#c9c2b8]">
                  {trace.join("\n")}
                </pre>
              )}
            </section>
          </>
        )}

        <footer className="border-t border-[#2a2438]/80 pt-8 text-center">
          <p className="font-serif text-sm italic text-[#8a8494]">
            Related ·{" "}
            <Link to="/chipset" className="text-emerald-300 hover:underline">
              QAI Chipset lab
            </Link>
            {" · "}
            <Link to="/caduceus/speculative" className="text-violet-300 hover:underline">
              Retrocausal Seal
            </Link>
          </p>
        </footer>
      </main>
      <SiteFooter />
    </div>
  );
}
