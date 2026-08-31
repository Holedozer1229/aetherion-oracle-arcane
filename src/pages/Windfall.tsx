import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Sparkles, Coins, ScrollText, Zap, Rocket } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AETHERION } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import {
  WINDFALL_HUNT_PATH,
  WINDFALL_HONESTY,
  WINDFALL_PAGE_PATH,
  type WindfallHunt,
} from "@/lib/windfallHunt";
import { WINDFALL_STATUS_PATH, type WindfallStatusSummary } from "@/lib/qai/manualClaimExport";
import { ManualClaimExportPanel } from "@/components/bridge/ManualClaimExportPanel";
import {
  DEPLOY_ALL_WINDFALL_PATH,
  DEPLOY_ALL_HONESTY,
  type DeployAllWindfall,
} from "@/lib/deployAllWindfall";
import {
  SPECULATIVE_WINDFALL_PATH,
  SPECULATIVE_WINDFALL_PAGE,
  type SpeculativeWindfall,
} from "@/lib/qai/speculativeWindfall";
import { SpeculativeRealToggle, useSpeculativeRealUi } from "@/components/SpeculativeRealToggle";

function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const pieces = Array.from({ length: 48 }, (_, i) => ({
    id: i,
    left: `${(i * 17 + 7) % 100}%`,
    delay: `${(i % 12) * 0.05}s`,
    color: ["#f0b429", "#3ecfcf", "#9b6dff", "#f472b6", "#34d399"][i % 5],
    rotate: `${(i * 47) % 360}deg`,
  }));
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden data-testid="windfall-confetti">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute top-0 h-2 w-2 animate-[confetti-fall_2.8s_ease-out_forwards] opacity-90"
          style={{
            left: p.left,
            backgroundColor: p.color,
            animationDelay: p.delay,
            transform: `rotate(${p.rotate})`,
          }}
        />
      ))}
    </div>
  );
}

function formatUsd(n: number): string {
  return n >= 1000 ? `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : `$${n.toFixed(2)}`;
}

export default function Windfall() {
  const [hunt, setHunt] = useState<WindfallHunt | null>(null);
  const [status, setStatus] = useState<WindfallStatusSummary | null>(null);
  const [deployAll, setDeployAll] = useState<DeployAllWindfall | null>(null);
  const [speculative, setSpeculative] = useState<SpeculativeWindfall | null>(null);
  const [loading, setLoading] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const speculativeRealOn = useSpeculativeRealUi();

  const loadHunt = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(WINDFALL_HUNT_PATH);
      if (!res.ok) throw new Error(`${res.status}`);
      const json = (await res.json()) as WindfallHunt;
      setHunt(json);
      try {
        const statusRes = await fetch(WINDFALL_STATUS_PATH);
        if (statusRes.ok) {
          const statusJson = (await statusRes.json()) as WindfallStatusSummary & { kind?: string };
          setStatus(statusJson);
        }
      } catch {
        /* status optional */
      }
      try {
        const deployRes = await fetch(DEPLOY_ALL_WINDFALL_PATH);
        if (deployRes.ok) {
          setDeployAll((await deployRes.json()) as DeployAllWindfall);
        }
      } catch {
        /* deploy-all optional */
      }
      try {
        const specRes = await fetch(SPECULATIVE_WINDFALL_PATH);
        if (specRes.ok) {
          setSpeculative((await specRes.json()) as SpeculativeWindfall);
        }
      } catch {
        /* speculative optional */
      }
      if (json.totals.recoverableTodayEth > 0 || json.totals.netRecoverableEth > 0) {
        setConfetti(true);
        setTimeout(() => setConfetti(false), 3000);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load windfall hunt");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHunt();
  }, [loadHunt]);

  return (
    <div className="relative min-h-screen text-foreground">
      <style>{`
        @keyframes confetti-fall {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
      <ConfettiBurst active={confetti} />
      <GalacticBackground />
      <PageHead
        title={`Windfall Oracle — honest micro-recovery · ${AETHERION}`}
        description={WINDFALL_HONESTY}
        path={WINDFALL_PAGE_PATH}
        ogType="website"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Windfall Oracle",
            url: siteUrl(WINDFALL_PAGE_PATH),
            description: WINDFALL_HONESTY,
          },
        ]}
      />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-20" data-testid="windfall-page">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Port
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Windfall</span>
        </nav>

        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs text-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            Caduceus Windfall Oracle
          </div>
          <h1 className="font-serif text-3xl tracking-tight md:text-4xl">Your honest windfall map</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            137 ETH is proof-ledger only. This oracle ranks every micro-cent and grant path you can actually pursue today.
          </p>
          <div className="mt-4 flex justify-center">
            <SpeculativeRealToggle />
          </div>
        </header>

        {hunt?.oracle && (
          <section
            className="mb-6 overflow-hidden rounded-xl border border-violet-400/25 bg-gradient-to-br from-violet-950/40 to-indigo-950/30 p-5 shadow-[0_0_60px_-20px_rgba(155,109,255,0.4)]"
            data-testid="windfall-oracle"
          >
            <p className="text-[10px] uppercase tracking-[0.3em] text-violet-300/80">Oracle reading</p>
            <h2 className="mt-2 font-serif text-2xl text-violet-100">{hunt.oracle.card}</h2>
            <p className="mt-1 text-sm text-violet-200/80">
              Caduceus · {hunt.oracle.caduceus.hexagram} · {hunt.oracle.caduceus.state} · harmony{" "}
              {hunt.oracle.caduceus.harmony}
            </p>
            <p className="mt-4 font-serif text-base italic leading-relaxed text-violet-50/90">{hunt.oracle.fortune}</p>
            <p className="mt-3 break-all font-mono text-[10px] text-violet-300/60">seal · {hunt.oracle.seal}</p>
          </section>
        )}

        {hunt && (
          <section className="mb-6 grid gap-3 sm:grid-cols-3" data-testid="windfall-totals">
            <div className="rounded-lg border border-emerald-400/20 bg-emerald-950/20 p-4 text-center">
              <Coins className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
              <p className="text-[10px] uppercase tracking-wider text-emerald-300/70">Net recoverable</p>
              <p className="mt-1 font-mono text-lg text-emerald-100">
                {hunt.totals.netRecoverableEth.toFixed(6)} ETH
              </p>
              <p className="text-xs text-emerald-300/80">{formatUsd(hunt.totals.netRecoverableUsd)}</p>
            </div>
            <div className="rounded-lg border border-cyan-400/20 bg-cyan-950/20 p-4 text-center">
              <Zap className="mx-auto mb-2 h-5 w-5 text-cyan-400" />
              <p className="text-[10px] uppercase tracking-wider text-cyan-300/70">Today (keys+gas)</p>
              <p className="mt-1 font-mono text-lg text-cyan-100">
                {hunt.totals.recoverableTodayEth.toFixed(6)} ETH
              </p>
              <p className="text-xs text-cyan-300/80">{formatUsd(hunt.totals.recoverableTodayUsd)}</p>
            </div>
            <div className="rounded-lg border border-amber-400/20 bg-amber-950/20 p-4 text-center">
              <ScrollText className="mx-auto mb-2 h-5 w-5 text-amber-400" />
              <p className="text-[10px] uppercase tracking-wider text-amber-300/70">Grant potential</p>
              <p className="mt-1 font-mono text-lg text-amber-100">
                {formatUsd(hunt.totals.grantPotentialUsd)}
              </p>
              <p className="text-xs text-amber-300/80">portal submission</p>
            </div>
          </section>
        )}

        {status && (
          <p className="mb-4 text-[10px] text-muted-foreground" data-testid="windfall-status-ts">
            Status refreshed {new Date(status.updatedAt).toLocaleString()} · top path:{" "}
            {status.topPath?.title ?? "—"} ({status.topPath?.netEth.toFixed(6) ?? "0"} ETH net)
          </p>
        )}

        <ManualClaimExportPanel className="mb-6" compact />

        {deployAll && (
          <section
            className="mb-6 rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-5"
            data-testid="deploy-all-windfall"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="mb-1 inline-flex items-center gap-2 text-xs text-cyan-300/80">
                  <Rocket className="h-3.5 w-3.5" />
                  Deploy all with recovered dust
                </div>
                <h2 className="font-serif text-lg text-cyan-100">Recovery → deploy queue</h2>
              </div>
              <Badge variant="outline" className="border-cyan-400/40 text-cyan-200">
                {deployAll.verdict}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-cyan-100/80">{deployAll.honestSummary}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3 text-center text-xs">
              <div className="rounded border border-cyan-400/15 bg-black/20 p-2">
                <p className="text-cyan-300/70">Net recoverable</p>
                <p className="font-mono text-sm">${deployAll.budget.netRecoverableUsd.toFixed(0)}</p>
              </div>
              <div className="rounded border border-cyan-400/15 bg-black/20 p-2">
                <p className="text-cyan-300/70">L1 deploy gas</p>
                <p className="font-mono text-sm">${deployAll.budget.totalDeployGasUsd.toFixed(2)}</p>
              </div>
              <div className="rounded border border-cyan-400/15 bg-black/20 p-2">
                <p className="text-cyan-300/70">L1 budget OK</p>
                <p className="font-mono text-sm">{deployAll.budget.coversAllL1Deploys ? "yes" : "no"}</p>
              </div>
            </div>
            {deployAll.logScale && (
              <div className="mt-4 rounded border border-violet-400/20 bg-violet-950/20 p-3" data-testid="log-scale-plan">
                <p className="text-[10px] uppercase tracking-wider text-violet-300/70">Log-scaled extraction plan</p>
                <p className="mt-1 font-mono text-xs text-violet-100">
                  {deployAll.logScale.recoveryCurve.multiPassPlan.passes.length} passes →{" "}
                  {deployAll.logScale.recoveryCurve.projectedTotalEth.toFixed(6)} ETH (~$
                  {deployAll.logScale.recoveryCurve.projectedTotalUsd.toFixed(2)})
                </p>
                <p className="mt-1 text-[10px] text-violet-300/60">{deployAll.logScale.formula}</p>
                <div className="mt-2 max-h-32 overflow-y-auto">
                  {deployAll.logScale.recoveryCurve.multiPassPlan.passes.slice(0, 8).map((p) => (
                    <div key={p.pass} className="flex justify-between font-mono text-[10px] text-violet-200/80">
                      <span>pass {p.pass}</span>
                      <span>{p.yieldEth.toFixed(6)} ETH</span>
                      <span className="text-violet-400/60">Δ={p.marginalLogGain.toFixed(4)}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {deployAll.logScale.recoveryCurve.honesty.note}
                </p>
              </div>
            )}
            <pre className="mt-4 overflow-x-auto rounded bg-black/40 p-3 font-mono text-[10px] text-cyan-200/90">
              npm run deploy:all-windfall{"\n"}
              DEPLOY_ALL_LIVE=1 npm run deploy:all-windfall
            </pre>
            <p className="mt-2 text-[10px] text-muted-foreground">{DEPLOY_ALL_HONESTY}</p>
          </section>
        )}

        {hunt?.logScale && (
          <section
            className="mb-6 rounded-xl border border-violet-400/25 bg-violet-950/20 p-5"
            data-testid="log-scale-curve"
          >
            <p className="text-[10px] uppercase tracking-[0.3em] text-violet-300/80">Log-scaled recovery curve</p>
            <p className="mt-2 font-mono text-sm text-violet-100">
              Projection: {hunt.logScale.recoveryCurve.projectedTotalEth.toFixed(6)} ETH (~$
              {hunt.logScale.recoveryCurve.projectedTotalUsd.toFixed(2)}) from{" "}
              {hunt.logScale.recoveryCurve.aggregateInitialEth.toFixed(6)} ETH stock
            </p>
            <p className="mt-1 text-xs text-violet-200/70">{hunt.logScale.formula}</p>
            <div className="mt-3 flex items-end gap-0.5 h-16" aria-hidden>
              {hunt.logScale.recoveryCurve.multiPassPlan.passes.slice(0, 12).map((p) => {
                const max = hunt.logScale.recoveryCurve.multiPassPlan.passes[0]?.yieldEth ?? 1;
                const h = Math.max(4, (p.yieldEth / max) * 100);
                return (
                  <div
                    key={p.pass}
                    className="flex-1 rounded-t bg-violet-500/60"
                    style={{ height: `${h}%` }}
                    title={`pass ${p.pass}: ${p.yieldEth.toFixed(6)} ETH`}
                  />
                );
              })}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">{hunt.logScale.recoveryCurve.honesty.note}</p>
          </section>
        )}

        <div className="mb-6 flex flex-wrap gap-3">
          <Button onClick={loadHunt} disabled={loading} data-testid="windfall-hunt-btn">
            {loading ? "Hunting…" : "One-click dry-run hunt"}
          </Button>
          <Button variant="outline" asChild>
            <Link to="/chipset">Windfall Oracle · chipset</Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={WINDFALL_HUNT_PATH} target="_blank" rel="noreferrer">
              JSON artifact
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a href={DEPLOY_ALL_WINDFALL_PATH} target="_blank" rel="noreferrer">
              Deploy-all artifact
            </a>
          </Button>
          <Button variant="outline" asChild data-testid="windfall-speculative-path-btn">
            <Link to={SPECULATIVE_WINDFALL_PAGE}>
              {speculativeRealOn ? "Run operational pipeline" : "Run speculative path"}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={SPECULATIVE_WINDFALL_PATH} target="_blank" rel="noreferrer">
              Speculative artifact
            </a>
          </Button>
        </div>

        {speculative && speculativeRealOn && (
          <section
            className="mb-6 rounded-xl border border-violet-400/25 bg-violet-950/20 p-5"
            data-testid="speculative-real-panel"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-violet-300/70">Speculative is Real</p>
                <h2 className="font-serif text-lg text-violet-100">Operational attestation chain</h2>
              </div>
              <Badge variant="outline" className="border-emerald-400/40 text-emerald-200">
                {speculative.verdict === "OPERATIONAL" ? "OPERATIONAL" : speculative.operationalVerdict ?? speculative.verdict}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-violet-100/80">{speculative.honestSummary}</p>
            <p className="mt-2 font-mono text-[10px] text-violet-300/60">
              Phase {speculative.currentPhase} · attest root {speculative.chronoloan.attestationRoot.slice(0, 18)}…
            </p>
            <pre className="mt-4 overflow-x-auto rounded bg-black/40 p-3 font-mono text-[10px] text-violet-200/90">
              npm run speculative:real{"\n"}
              SPECULATIVE_REAL=1 npm run deploy:all-windfall
            </pre>
            <p className="mt-2 text-[10px] text-muted-foreground">
              Phases execute · seals bind · paths run. 137 ETH proof-ledger still requires bridge balance.
            </p>
          </section>
        )}

        {error && (
          <p className="mb-4 text-sm text-red-400" data-testid="windfall-error">
            Artifact missing — run <code className="text-xs">npm run windfall:hunt</code> ({error})
          </p>
        )}

        {hunt && (
          <>
            <p className="mb-4 rounded-lg border border-border/50 bg-muted/20 px-4 py-3 text-sm" data-testid="windfall-summary">
              <Badge variant="outline" className="mr-2">
                {hunt.verdict}
              </Badge>
              {hunt.honestSummary}
            </p>

            <section className="space-y-3" data-testid="windfall-paths">
              <h2 className="font-serif text-lg">Ranked recovery paths</h2>
              {hunt.paths.map((p) => (
                <article
                  key={p.id}
                  className="rounded-lg border border-border/40 bg-background/40 p-4 backdrop-blur-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] text-muted-foreground">#{p.rank}</span>
                      <h3 className="font-medium">{p.title}</h3>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm text-emerald-300">{formatUsd(p.netUsd)} net</p>
                      {p.recoverableToday ? (
                        <Badge className="mt-1 bg-emerald-600/80">recoverable today</Badge>
                      ) : (
                        <Badge variant="secondary" className="mt-1">
                          {p.category.replace("_", " ")}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{p.honesty.note}</p>
                  {p.commands.length > 0 && (
                    <pre className="mt-2 overflow-x-auto rounded bg-black/30 p-2 font-mono text-[10px] text-cyan-200/90">
                      {p.commands.join("\n")}
                    </pre>
                  )}
                </article>
              ))}
            </section>

            <section className="mt-8 rounded-lg border border-border/40 p-4" data-testid="windfall-playbook">
              <h2 className="font-serif text-lg">Personalized playbook</h2>
              <p className="mt-1 text-sm text-muted-foreground">For {hunt.playbook.personalizedFor}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {hunt.playbook.nextHumanActions.map((a) => (
                  <li key={a} className="flex gap-2">
                    <span className="text-amber-400">→</span>
                    {a}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">
                Founder ·{" "}
                <a href={`mailto:${hunt.playbook.founderEmail}`} className="text-cyan-400 underline">
                  {hunt.playbook.founderEmail}
                </a>{" "}
                ·{" "}
                <a href={hunt.playbook.pitchDeck} className="text-cyan-400 underline">
                  pitch deck
                </a>
              </p>
            </section>
          </>
        )}

        <p className="mt-8 text-xs text-muted-foreground" data-testid="windfall-honesty">
          {WINDFALL_HONESTY}
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
