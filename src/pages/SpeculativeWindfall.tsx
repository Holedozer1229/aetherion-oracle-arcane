// /caduceus/speculative/windfall — Chronoloan Attestation Loop
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Hourglass, Sparkles, Zap, ScrollText } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AETHERION } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import {
  SPECULATIVE_WINDFALL_PATH,
  SPECULATIVE_WINDFALL_PAGE,
  SPECULATIVE_WINDFALL_THESIS,
  SPECULATIVE_WINDFALL_HONESTY,
  PHASE_LABELS,
  type SpeculativeWindfall,
} from "@/lib/qai/speculativeWindfall";
import { SPECULATIVE_REAL_THESIS } from "@/lib/qai/speculativeReal";
import { SpeculativeRealToggle, useSpeculativeRealUi } from "@/components/SpeculativeRealToggle";
import { SPECULATION_DISCLAIMER } from "@/lib/retrocausalSeal";

function PhaseBadge({ kind }: { kind: "grounded" | "attestation" | "speculative" | "release" }) {
  const colors = {
    grounded: "border-emerald-500/50 text-emerald-300",
    attestation: "border-blue-500/50 text-blue-300",
    speculative: "border-violet-500/50 text-violet-300",
    release: "border-red-500/50 text-red-300",
  };
  return (
    <Badge variant="outline" className={`text-[9px] uppercase tracking-[0.28em] ${colors[kind]}`}>
      {kind}
    </Badge>
  );
}

export default function SpeculativeWindfallPage() {
  const [report, setReport] = useState<SpeculativeWindfall | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const speculativeRealOn = useSpeculativeRealUi();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(SPECULATIVE_WINDFALL_PATH);
      if (!res.ok) throw new Error(`${res.status}`);
      setReport((await res.json()) as SpeculativeWindfall);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load artifact");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Speculative Windfall Path · ${AETHERION}`}
        description={SPECULATIVE_WINDFALL_HONESTY}
        path={SPECULATIVE_WINDFALL_PAGE}
        ogType="article"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Speculative Windfall Path",
            url: siteUrl(SPECULATIVE_WINDFALL_PAGE),
            description: SPECULATIVE_WINDFALL_HONESTY,
          },
        ]}
      />

      <main className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20" data-testid="speculative-windfall-page">
        <nav className="mb-8 flex items-center gap-1.5 text-xs text-[#8a8494]">
          <Link to="/" className="hover:text-[#e8e4dc]">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-[#e8e4dc]">
            Retrocausal Seal
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-[#e8e4dc]">Windfall Path</span>
        </nav>

        <header className="mb-10 border-b border-[#2a2438]/80 pb-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300">
              {speculativeRealOn ? "operational" : "speculation"}
            </Badge>
            <Badge variant="outline" className="border-emerald-500/50 text-[9px] uppercase tracking-[0.28em] text-emerald-300">
              Phase 0–II execute
            </Badge>
          </div>
          <SpeculativeRealToggle className="mb-4" />
          <h1 className="font-serif text-3xl font-light tracking-tight text-[#f5f0e6] md:text-4xl" data-testid="sw-title">
            Chronoloan Attestation Loop
          </h1>
          <p className="mt-4 font-serif text-base leading-relaxed text-[#a89fb8] italic">
            {speculativeRealOn ? SPECULATIVE_REAL_THESIS : SPECULATIVE_WINDFALL_THESIS}
          </p>
          <p className="mt-4 rounded border border-amber-900/40 bg-amber-950/20 px-4 py-3 font-mono text-[11px] text-amber-200/90">
            {SPECULATION_DISCLAIMER}
          </p>
        </header>

        <section className="mb-8 grid gap-3 sm:grid-cols-2" data-testid="phase-labels">
          {PHASE_LABELS.map((p) => (
            <div key={p.phase} className="rounded border border-[#2a2438]/60 bg-[#0a0810]/60 p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="font-mono text-xs text-[#8a8494]">Phase {p.phase}</span>
                <PhaseBadge kind={p.kind} />
                {p.executable && (
                  <Badge variant="outline" className="border-emerald-600/40 text-[8px] text-emerald-400">
                    runnable
                  </Badge>
                )}
              </div>
              <h2 className="font-display text-sm uppercase tracking-wider text-[#d4c4f0]">{p.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#8a8494]">{p.summary}</p>
            </div>
          ))}
        </section>

        <div className="mb-8 flex flex-wrap gap-3">
          <Button onClick={load} disabled={loading} data-testid="speculative-windfall-run-btn">
            {loading ? "Loading…" : speculativeRealOn ? "Load operational artifact" : "Run speculative path"}
          </Button>
          <Button variant="outline" asChild>
            <Link to="/windfall">Windfall Oracle</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/caduceus/speculative">Retrocausal Seal</Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={SPECULATIVE_WINDFALL_PATH} target="_blank" rel="noreferrer">
              JSON artifact
            </a>
          </Button>
        </div>

        {error && (
          <p className="mb-4 text-sm text-red-400" data-testid="sw-error">
            Artifact missing — run <code className="text-xs">npm run speculative:real</code> ({error})
          </p>
        )}

        {report && (
          <>
            <p className="mb-6 rounded-lg border border-[#2a2438]/60 bg-[#0a0810]/40 px-4 py-3 text-sm" data-testid="sw-summary">
              <Badge variant="outline" className="mr-2 border-violet-500/40 text-violet-300">
                {report.verdict}
              </Badge>
              Phase {report.currentPhase} · {report.honestSummary}
            </p>

            <section className="mb-6 rounded border border-blue-900/30 bg-blue-950/10 p-5" data-testid="oracle-seed">
              <div className="mb-3 flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-400" />
                <h2 className="font-display text-xs uppercase tracking-[0.22em] text-blue-300">Oracle seed chain</h2>
                <PhaseBadge kind="attestation" />
              </div>
              <dl className="space-y-1 font-mono text-[10px] text-blue-200/80">
                <div className="flex justify-between gap-2">
                  <dt>Tetra tip</dt>
                  <dd className="truncate">{report.oracleSeed.tetraTipHash.slice(0, 24)}…</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>CREATE2</dt>
                  <dd className="truncate">{report.oracleSeed.predictedCreate2.slice(0, 24)}…</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>PoS attest</dt>
                  <dd className="truncate">{report.oracleSeed.posAttestationHash.slice(0, 24)}…</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>STARK bind</dt>
                  <dd className="truncate">{report.oracleSeed.starkPublicInputBinding.slice(0, 24)}…</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>cos(0)</dt>
                  <dd>{report.oracleSeed.unityFixedPoint.cosZero} · f(1)={report.oracleSeed.unityFixedPoint.fxAtOne}</dd>
                </div>
              </dl>
            </section>

            <section className="mb-6 rounded border border-emerald-900/30 bg-emerald-950/10 p-5" data-testid="mcl-loop">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h2 className="font-display text-xs uppercase tracking-[0.22em] text-emerald-300">Micro-Causality Loop</h2>
                <PhaseBadge kind="grounded" />
              </div>
              <p className="text-xs text-emerald-200/70">{report.microCausalityLoop.note}</p>
              <p className="mt-2 font-mono text-sm text-emerald-100">
                {report.microCausalityLoop.passCount} passes · loop root {report.microCausalityLoop.loopRoot.slice(0, 18)}…
              </p>
              <div className="mt-2 max-h-28 overflow-y-auto">
                {report.microCausalityLoop.passes.slice(0, 6).map((p) => (
                  <div key={p.pass} className="flex justify-between font-mono text-[10px] text-emerald-200/70">
                    <span>pass {p.pass}</span>
                    <span>{p.yieldEth.toFixed(6)} ETH</span>
                    <span>Δ={p.marginalLogGain.toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mb-6 rounded border border-violet-900/30 bg-violet-950/10 p-5" data-testid="chronoloan">
              <div className="mb-3 flex items-center gap-2">
                <Hourglass className="h-4 w-4 text-violet-400" />
                <h2 className="font-display text-xs uppercase tracking-[0.22em] text-violet-300">Chronoloan intent</h2>
                <PhaseBadge kind="speculative" />
              </div>
              <p className="text-xs text-violet-200/70">{report.chronoloan.note}</p>
              <p className="mt-2 font-mono text-[10px] text-violet-300/80">
                lender: null · spendable: false · NOT Aave collateral
              </p>
            </section>

            <section className="mb-6 rounded border border-[#2a2438]/60 p-5" data-testid="phase-steps">
              <div className="mb-3 flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-[#8a8494]" />
                <h2 className="font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">Phase playbook</h2>
              </div>
              <ul className="space-y-2">
                {report.phaseSteps.map((s) => (
                  <li key={s.id} className="rounded border border-[#2a2438]/40 px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-[#8a8494]">Phase {s.phase}</span>
                      <span className="font-medium text-[#e8e4dc]">{s.title}</span>
                      {s.executable ? (
                        <Badge variant="outline" className="border-emerald-600/40 text-[8px] text-emerald-400">
                          executable
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-violet-600/40 text-[8px] text-violet-400">
                          speculative
                        </Badge>
                      )}
                    </div>
                    <pre className="mt-1 overflow-x-auto font-mono text-[10px] text-cyan-300/70">{s.command}</pre>
                  </li>
                ))}
              </ul>
            </section>

            <pre className="overflow-x-auto rounded bg-black/40 p-3 font-mono text-[10px] text-cyan-200/90">
              {report.liveCommandSequence.join("\n")}
            </pre>
          </>
        )}

        <p className="mt-8 text-xs text-[#8a8494]" data-testid="sw-honesty">
          {SPECULATIVE_WINDFALL_HONESTY}
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
