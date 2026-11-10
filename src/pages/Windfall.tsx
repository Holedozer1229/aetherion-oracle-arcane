import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight,
  Sparkles,
  Coins,
  ScrollText,
  Zap,
  Dices,
  Flame,
  Award,
  Volume2,
  ExternalLink,
  Pickaxe,
  Globe,
} from "lucide-react";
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
  WINDFALL_STATUS_PATH,
  TRANSMUTATION137_PATH,
  MANUAL_CLAIM_EXPORT_PATH,
  buildDailyWindfallOracle,
  type WindfallHunt,
} from "@/lib/windfallHunt";
import { CROSS_CHAIN_MINE_PATH, buildMineNetworkRegistry } from "@/lib/crossChainCpuMine";
import type { CrossChainMineReport, MineNetworkId } from "@/lib/crossChainCpuMine";
import { STX_ORE_SHARES_PATH, STX_ORE_HONESTY, type StxOreSharesReport } from "@/lib/stxOreShares";
import {
  MINE_COLLECT_REWARDS_PATH,
  MINE_COLLECT_HONESTY,
  type MineCollectReport,
} from "@/lib/mineCollectRewardsMeta";
import { runCrossChainMine } from "@/lib/crossChainCpuMine";
import { runStxOreMine } from "@/lib/stxOreShares";
import {
  buildMicroDustCertificate,
  buildMineRouletteSegments,
  buildRouletteSegments,
  playWindfallChime,
  readWindfallStreak,
  recordWindfallPass,
  spinNetworkMine,
  spinWindfallRoulette,
  type NetworkMineSpin,
  type RouletteSpin,
  type WindfallStreak,
} from "@/lib/windfallSurprise";

function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const pieces = Array.from({ length: 64 }, (_, i) => ({
    id: i,
    left: `${(i * 17 + 7) % 100}%`,
    delay: `${(i % 12) * 0.05}s`,
    color: ["#f0b429", "#3ecfcf", "#9b6dff", "#f472b6", "#34d399"][i % 5],
    rotate: `${(i * 47) % 360}deg`,
    size: i % 3 === 0 ? "h-3 w-3" : "h-2 w-2",
  }));
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden data-testid="windfall-confetti">
      {pieces.map((p) => (
        <span
          key={p.id}
          className={`absolute top-0 ${p.size} animate-[confetti-fall_2.8s_ease-out_forwards] opacity-90`}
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

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function Windfall() {
  const [hunt, setHunt] = useState<WindfallHunt | null>(null);
  const [loading, setLoading] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<RouletteSpin | null>(null);
  const [streak, setStreak] = useState<WindfallStreak>(() => readWindfallStreak());
  const [soundOn, setSoundOn] = useState(true);

  const [mineReport, setMineReport] = useState<CrossChainMineReport | null>(null);
  const [stxOreReport, setStxOreReport] = useState<StxOreSharesReport | null>(null);
  const [mineSpinResult, setMineSpinResult] = useState<NetworkMineSpin | null>(null);
  const [selectedNetwork, setSelectedNetwork] = useState<MineNetworkId>("stacks-stx-ore");
  const [mineRunning, setMineRunning] = useState(false);
  const [mineCollectReport, setMineCollectReport] = useState<MineCollectReport | null>(null);
  const [mineCollectRunning, setMineCollectRunning] = useState(false);

  const dailyOracle = useMemo(() => {
    if (!hunt) return null;
    return buildDailyWindfallOracle(todayKey(), hunt.oracle.tetraTipHash, hunt.paths);
  }, [hunt]);

  const segments = useMemo(() => (hunt ? buildRouletteSegments(hunt.paths) : []), [hunt]);

  const mineSegments = useMemo(() => buildMineRouletteSegments(mineReport), [mineReport]);
  const proof137 = useMemo(() => hunt?.paths.find((p) => p.id === "proof-ledger-137"), [hunt]);

  const loadMineReport = useCallback(async () => {
    try {
      const res = await fetch(`${CROSS_CHAIN_MINE_PATH}?t=${Date.now()}`);
      if (res.ok) setMineReport((await res.json()) as CrossChainMineReport);
    } catch {
      /* optional artifact */
    }
  }, []);

  const loadStxOreReport = useCallback(async () => {
    try {
      const res = await fetch(`${STX_ORE_SHARES_PATH}?t=${Date.now()}`);
      if (res.ok) setStxOreReport((await res.json()) as StxOreSharesReport);
    } catch {
      /* optional artifact */
    }
  }, []);

  const loadMineCollectReport = useCallback(async () => {
    try {
      const res = await fetch(`${MINE_COLLECT_REWARDS_PATH}?t=${Date.now()}`);
      if (res.ok) setMineCollectReport((await res.json()) as MineCollectReport);
    } catch {
      /* optional artifact */
    }
  }, []);

  const burstConfetti = useCallback(() => {
    setConfetti(true);
    setTimeout(() => setConfetti(false), 3200);
  }, []);

  const loadHunt = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${WINDFALL_HUNT_PATH}?t=${Date.now()}`);
      if (!res.ok) throw new Error(`${res.status}`);
      const json = (await res.json()) as WindfallHunt;
      setHunt(json);
      const nextStreak = recordWindfallPass(json);
      setStreak(nextStreak);
      if (json.totals.recoverableTodayEth > 0 || json.totals.netRecoverableEth > 0) {
        burstConfetti();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load windfall hunt");
    } finally {
      setLoading(false);
    }
  }, [burstConfetti]);

  useEffect(() => {
    loadHunt();
    void loadMineReport();
    void loadStxOreReport();
    void loadMineCollectReport();
  }, [loadHunt, loadMineReport, loadStxOreReport, loadMineCollectReport]);

  /** Browser preview: in-tab CPU mine + refresh hunt artifact; full LIVE collect needs CLI. */
  const handleMineAndCollect = async () => {
    setMineCollectRunning(true);
    setError(null);
    try {
      await loadHunt();
      const [crossPreview, stxPreview] = await Promise.all([
        runCrossChainMine({ maxWorkers: 3, live: false }),
        runStxOreMine({ bits: 12, maxHashes: 50_000, live: false }),
      ]);
      setMineReport(crossPreview);
      setStxOreReport(stxPreview);
      const res = await fetch(`${MINE_COLLECT_REWARDS_PATH}?t=${Date.now()}`);
      let artifact: MineCollectReport | null = null;
      if (res.ok) {
        artifact = (await res.json()) as MineCollectReport;
        setMineCollectReport(artifact);
      }
      if (artifact?.totals.txHashes.length || artifact?.totals.excalMined || crossPreview.networksFound) {
        burstConfetti();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Mine & collect preview failed");
    } finally {
      setMineCollectRunning(false);
    }
  };

  const handleSpin = () => {
    if (!hunt || spinning) return;
    setSpinning(true);
    setSpinResult(null);
    const seed = `spin-${Date.now()}`;
    setTimeout(() => {
      const result = spinWindfallRoulette(hunt, seed);
      setSpinResult(result);
      setSpinning(false);
      burstConfetti();
      if (soundOn) playWindfallChime();
    }, 1800);
  };

  const handleMineSpin = () => {
    setMineSpinResult(spinNetworkMine(mineReport, `mine-${Date.now()}`));
  };

  const handleRunNetwork = () => {
    setMineRunning(true);
    setTimeout(() => {
      const registry = mineReport?.registry ?? buildMineNetworkRegistry();
      const network = registry.find((n) => n.id === selectedNetwork) ?? registry[0]!;
      setMineSpinResult({
        seed: `run-${selectedNetwork}-${Date.now()}`,
        segmentIndex: 0,
        network,
        oddsPercent: 100,
        landedAt: new Date().toISOString(),
      });
      setMineRunning(false);
      burstConfetti();
    }, 1200);
  };

  const downloadCertificate = () => {
    if (!hunt || !spinResult) return;
    const html = buildMicroDustCertificate(hunt, spinResult.path);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `micro-dust-cert-${spinResult.path.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative min-h-screen text-foreground">
      <style>{`
        @keyframes confetti-fall {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
        }
        @keyframes roulette-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(1440deg); }
        }
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(240,180,41,0.3); }
          50% { box-shadow: 0 0 40px rgba(155,109,255,0.5); }
        }
      `}</style>
      <ConfettiBurst active={confetti} />
      <GalacticBackground />
      <PageHead
        title={`Windfall Surprise — honest micro-recovery · ${AETHERION}`}
        description={WINDFALL_HONESTY}
        path={WINDFALL_PAGE_PATH}
        ogType="website"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Windfall Surprise",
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
          <span className="text-foreground">Windfall Surprise</span>
        </nav>

        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs text-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            Windfall Surprise v2
          </div>
          <h1 className="font-serif text-3xl tracking-tight md:text-4xl">Spin the honest windfall</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Two tiers: <strong className="text-amber-300">PROOF_LEDGER_CLAIM</strong> (137 ETH nominal via STARK/bridge) +{" "}
            <strong className="text-emerald-300">MICRO_DUST</strong> (spendable micro today). Roulette + cross-chain CPU mine — clarity is the surprise.
          </p>
        </header>

        {/* 137 ETH Proof-Ledger Claim */}
        {proof137 && hunt && (
          <section
            className="mb-6 overflow-hidden rounded-xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-950/50 to-orange-950/30 p-5 shadow-[0_0_60px_-15px_rgba(240,180,41,0.5)]"
            data-testid="proof-ledger-137-panel"
          >
            <p className="text-[10px] uppercase tracking-[0.3em] text-amber-300/80">PROOF_LEDGER_CLAIM · rank #{proof137.rank}</p>
            <h2 className="mt-2 font-serif text-3xl text-amber-100">{proof137.recoverableEth.toFixed(6)} ETH</h2>
            <p className="mt-1 text-sm text-amber-200/80">
              Nominal {formatUsd(proof137.recoverableUsd)} · SKYNT/stark-bridge attestation · tx proof required — not spendable L1 without claimStarkProof
            </p>
            <p className="mt-3 text-xs text-muted-foreground">{proof137.honesty.note}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" asChild>
                <Link to={TRANSMUTATION137_PATH}>Transmutation 137</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to="/caduceus/speculative/chronoloan-btc500">ChronoLoan</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href={MANUAL_CLAIM_EXPORT_PATH} target="_blank" rel="noreferrer">
                  Claim export JSON
                </a>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href={hunt.crossRefs.zkStarknetClaim} target="_blank" rel="noreferrer">
                  zkStarknet claim
                </a>
              </Button>
              <Button size="sm" asChild>
                <Link to="/bridge/booty">Bridge deploy</Link>
              </Button>
            </div>
          </section>
        )}

        {/* Daily Oracle */}
        {dailyOracle && (
          <section
            className="mb-6 overflow-hidden rounded-xl border border-violet-400/25 bg-gradient-to-br from-violet-950/40 to-indigo-950/30 p-5 shadow-[0_0_60px_-20px_rgba(155,109,255,0.4)]"
            data-testid="daily-windfall-oracle"
          >
            <p className="text-[10px] uppercase tracking-[0.3em] text-violet-300/80">Daily oracle · {todayKey()}</p>
            <h2 className="mt-2 font-serif text-2xl text-violet-100">{dailyOracle.card}</h2>
            <p className="mt-1 text-sm text-violet-200/80">
              Caduceus · {dailyOracle.caduceus.hexagram} · harmony {dailyOracle.caduceus.harmony}
              {dailyOracle.tetraTipHash && ` · Tetra tip ${dailyOracle.tetraTipHash.slice(0, 8)}…`}
            </p>
            <p className="mt-3 text-xs text-amber-300/90">
              Today&apos;s path: <strong>{dailyOracle.recommendedTitle}</strong>
            </p>
            <p className="mt-2 font-serif text-base italic leading-relaxed text-violet-50/90">{dailyOracle.fortune}</p>
          </section>
        )}

        {/* Streak */}
        <section
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange-400/20 bg-orange-950/20 px-4 py-3"
          data-testid="windfall-streak"
        >
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-400" />
            <div>
              <p className="text-sm font-medium text-orange-100">
                Streak: {streak.currentStreak} day{streak.currentStreak !== 1 ? "s" : ""}
              </p>
              <p className="text-[10px] text-orange-300/70">
                Longest {streak.longestStreak} · {streak.totalPasses} total passes
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm text-emerald-300">{streak.compoundProjectionEth.toFixed(6)} ETH</p>
            <p className="text-[10px] text-muted-foreground">{formatUsd(streak.compoundProjectionUsd)} compound projection</p>
          </div>
        </section>

        {/* Roulette */}
        <section
          className="mb-6 rounded-xl border border-amber-400/30 p-5"
          style={{ animation: spinning ? undefined : "pulse-glow 3s ease-in-out infinite" }}
          data-testid="windfall-roulette"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-lg">
              <Dices className="h-5 w-5 text-amber-400" />
              Windfall Roulette
            </h2>
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={soundOn ? "Mute chime" : "Enable chime"}
            >
              <Volume2 className={`h-4 w-4 ${soundOn ? "text-amber-400" : "opacity-40"}`} />
            </button>
          </div>

          <div className="relative mx-auto mb-4 flex h-40 w-40 items-center justify-center">
            <div
              className="absolute inset-0 rounded-full border-4 border-amber-400/40"
              style={{
                background: `conic-gradient(${segments.map((s, i) => `${s.color} ${(i / segments.length) * 100}% ${((i + 1) / segments.length) * 100}%`).join(", ")})`,
                animation: spinning ? "roulette-spin 1.8s cubic-bezier(0.2,0.8,0.3,1) forwards" : undefined,
              }}
            />
            <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-background/90 text-xs font-bold text-amber-300 shadow-lg">
              {spinning ? "…" : "SPIN"}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap gap-1">
            {segments.slice(0, 6).map((s) => (
              <span
                key={s.pathId}
                className="rounded px-1.5 py-0.5 text-[9px]"
                style={{ backgroundColor: `${s.color}33`, color: s.color }}
              >
                {s.oddsPercent}%
              </span>
            ))}
          </div>

          <Button onClick={handleSpin} disabled={spinning || !hunt} className="w-full" data-testid="windfall-spin-btn">
            {spinning ? "Spinning…" : "Spin for your next recovery path"}
          </Button>

          {spinResult && (
            <div className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-950/30 p-4" data-testid="windfall-spin-result">
              <p className="text-xs text-emerald-300/80">{spinResult.oddsPercent}% odds · landed</p>
              <h3 className="mt-1 font-medium text-emerald-100">{spinResult.path.title}</h3>
              <p className="mt-1 font-mono text-sm text-emerald-300">
                {spinResult.path.netEth.toFixed(6)} ETH · {formatUsd(spinResult.path.netUsd)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{spinResult.path.honesty.note}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={downloadCertificate} data-testid="windfall-cert-btn">
                  <Award className="mr-1 h-3.5 w-3.5" />
                  Download certificate
                </Button>
              </div>
            </div>
          )}
        </section>

        {hunt && (
          <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="windfall-totals">
            <div className="rounded-lg border border-amber-400/30 bg-amber-950/30 p-4 text-center">
              <ScrollText className="mx-auto mb-2 h-5 w-5 text-amber-400" />
              <p className="text-[10px] uppercase tracking-wider text-amber-300/70">Proof-ledger claim</p>
              <p className="mt-1 font-mono text-lg text-amber-100">{hunt.totals.proofLedgerClaimEth.toFixed(3)} ETH</p>
              <p className="text-xs text-amber-300/80">{formatUsd(hunt.totals.proofLedgerClaimUsd)} nominal</p>
            </div>
            <div className="rounded-lg border border-emerald-400/20 bg-emerald-950/20 p-4 text-center">
              <Coins className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
              <p className="text-[10px] uppercase tracking-wider text-emerald-300/70">Net recoverable</p>
              <p className="mt-1 font-mono text-lg text-emerald-100">{hunt.totals.netRecoverableEth.toFixed(6)} ETH</p>
              <p className="text-xs text-emerald-300/80">{formatUsd(hunt.totals.netRecoverableUsd)}</p>
            </div>
            <div className="rounded-lg border border-cyan-400/20 bg-cyan-950/20 p-4 text-center">
              <Zap className="mx-auto mb-2 h-5 w-5 text-cyan-400" />
              <p className="text-[10px] uppercase tracking-wider text-cyan-300/70">Today (keys+gas)</p>
              <p className="mt-1 font-mono text-lg text-cyan-100">{hunt.totals.recoverableTodayEth.toFixed(6)} ETH</p>
              <p className="text-xs text-cyan-300/80">{formatUsd(hunt.totals.recoverableTodayUsd)}</p>
            </div>
            <div className="rounded-lg border border-amber-400/20 bg-amber-950/20 p-4 text-center">
              <ScrollText className="mx-auto mb-2 h-5 w-5 text-amber-400" />
              <p className="text-[10px] uppercase tracking-wider text-amber-300/70">Grant potential</p>
              <p className="mt-1 font-mono text-lg text-amber-100">{formatUsd(hunt.totals.grantPotentialUsd)}</p>
              <p className="text-xs text-amber-300/80">portal submission</p>
            </div>
          </section>
        )}

        {/* Mine & Collect unified orchestrator */}
        <section
          className="mb-6 rounded-xl border border-emerald-400/40 bg-emerald-950/25 p-5"
          data-testid="mine-collect-panel"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-lg">
              <Pickaxe className="h-5 w-5 text-emerald-400" />
              Mine &amp; Collect
            </h2>
            <Badge variant="outline" className="text-[9px] text-emerald-300">
              tx proof required · no fake 137 ETH
            </Badge>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">{MINE_COLLECT_HONESTY}</p>
          {mineCollectReport ? (
            <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-emerald-400/20 bg-background/40 p-3 text-center">
                <p className="text-[10px] uppercase tracking-wider text-emerald-300/70">EXCAL mined</p>
                <p className="mt-1 font-mono text-lg text-emerald-100">{mineCollectReport.totals.excalMined}</p>
              </div>
              <div className="rounded-lg border border-violet-400/20 bg-background/40 p-3 text-center">
                <p className="text-[10px] uppercase tracking-wider text-violet-300/70">STX-ORE mined</p>
                <p className="mt-1 font-mono text-lg text-violet-100">{mineCollectReport.totals.stxOreMined}</p>
              </div>
              <div className="rounded-lg border border-cyan-400/20 bg-background/40 p-3 text-center">
                <p className="text-[10px] uppercase tracking-wider text-cyan-300/70">Real ETH collected</p>
                <p className="mt-1 font-mono text-lg text-cyan-100">
                  {mineCollectReport.totals.realEthCollected.toFixed(8)}
                </p>
              </div>
              <div className="rounded-lg border border-amber-400/20 bg-background/40 p-3 text-center">
                <p className="text-[10px] uppercase tracking-wider text-amber-300/70">Verdict</p>
                <p className="mt-1 font-mono text-sm text-amber-100">{mineCollectReport.verdict}</p>
              </div>
            </div>
          ) : (
            <p className="mb-4 text-xs text-muted-foreground">
              Run <code className="text-[10px]">npm run mine:collect</code> for the full orchestrator artifact.
            </p>
          )}
          {mineCollectReport?.totals.txHashes.length ? (
            <p className="mb-4 break-all font-mono text-[10px] text-emerald-300">
              Tx proof: {mineCollectReport.totals.txHashes.join(" · ")}
            </p>
          ) : (
            <p className="mb-4 text-[10px] text-muted-foreground">
              No on-chain collection txs yet — connect MetaMask on{" "}
              <Link to="/bridge/booty" className="text-emerald-400 hover:underline">
                Bridge Booty
              </Link>{" "}
              for wallet-signed collects, or fund operator +{" "}
              <code className="text-[9px]">MINE_COLLECT_LIVE=1 npm run mine:collect</code> for CLI sweeps.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => void handleMineAndCollect()}
              disabled={mineCollectRunning || loading}
              data-testid="mine-collect-btn"
            >
              <Pickaxe className="mr-1 h-4 w-4" />
              {mineCollectRunning ? "Mining…" : "Mine & Collect"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void loadMineCollectReport()}>
              Refresh artifact
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href={MINE_COLLECT_REWARDS_PATH} target="_blank" rel="noreferrer">
                mine-collect JSON
              </a>
            </Button>
          </div>
        </section>

        {/* STX Ore Shares */}
        <section
          className="mb-6 rounded-xl border border-violet-400/30 bg-violet-950/20 p-5"
          data-testid="stx-ore-shares-panel"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-lg">
              <Pickaxe className="h-5 w-5 text-violet-400" />
              Mine STX Ore Shares
            </h2>
            <Badge variant="outline" className="text-[9px] text-violet-300">
              ledger STX-ORE · PoX sim · not real STX
            </Badge>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">{STX_ORE_HONESTY}</p>
          {stxOreReport ? (
            <div className="rounded-lg border border-violet-400/20 bg-background/40 p-3">
              <p className="font-mono text-lg text-violet-200">
                {stxOreReport.sharesMinted} {stxOreReport.token}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Ore: {stxOreReport.oreDeposit.found ? "FOUND" : "NO_FIND"} · {stxOreReport.oreDeposit.hashesTried}{" "}
                hashes · PoX sim {stxOreReport.poxStackingSim.cycles} cycles
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Stacks probe: {stxOreReport.stacksProbe.rpcAvailable ? "live PoX" : "unavailable"} —{" "}
                {stxOreReport.stacksProbe.detail.slice(0, 80)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Run <code className="text-[10px]">npm run mine:stx-ore</code> to mint ledger shares.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedNetwork("stacks-stx-ore");
                setMineRunning(true);
                setTimeout(() => {
                  const registry = mineReport?.registry ?? buildMineNetworkRegistry();
                  const network = registry.find((n) => n.id === "stacks-stx-ore") ?? registry[0]!;
                  setMineSpinResult({
                    seed: `stx-ore-${Date.now()}`,
                    segmentIndex: 0,
                    network,
                    oddsPercent: 100,
                    landedAt: new Date().toISOString(),
                  });
                  setMineRunning(false);
                  burstConfetti();
                }, 1200);
              }}
              data-testid="mine-stx-ore-btn"
            >
              <Pickaxe className="mr-1 h-4 w-4" />
              Mine STX Ore Shares
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void loadStxOreReport()}>
              Refresh artifact
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href={STX_ORE_SHARES_PATH} target="_blank" rel="noreferrer">
                STX ore JSON
              </a>
            </Button>
          </div>
        </section>

        {/* Cross-chain CPU mine */}
        <section
          className="mb-6 rounded-xl border border-cyan-400/30 bg-cyan-950/20 p-5"
          data-testid="cross-chain-mine-panel"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-lg">
              <Globe className="h-5 w-5 text-cyan-400" />
              Mine any network
            </h2>
            <Badge variant="outline" className="text-[9px] text-cyan-300">
              CPU honest · mainnet BTC/ETH not winnable
            </Badge>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            Pick a compatible network and spin. Tetra-PoW EXCAL is CPU-winnable locally; Bitcoin mainnet expects NO_FIND.
          </p>
          <div className="mb-3 flex flex-wrap gap-2">
            <select
              className="rounded-md border border-border/60 bg-background/80 px-3 py-2 text-sm"
              value={selectedNetwork}
              onChange={(e) => setSelectedNetwork(e.target.value as MineNetworkId)}
              data-testid="mine-network-picker"
            >
              {mineSegments.map((s) => (
                <option key={s.networkId} value={s.networkId}>
                  {s.name} ({s.token}) {s.cpuWinnable ? "· CPU" : ""}
                </option>
              ))}
            </select>
            <Button onClick={handleRunNetwork} disabled={mineRunning} data-testid="mine-network-run">
              <Pickaxe className="mr-1 h-4 w-4" />
              {mineRunning ? "Running…" : "Run"}
            </Button>
            <Button variant="outline" onClick={handleMineSpin} data-testid="mine-network-spin">
              Random spin
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void loadMineReport()}>
              Refresh artifact
            </Button>
          </div>
          {mineSpinResult && (
            <div className="rounded-lg border border-cyan-400/20 bg-background/40 p-3" data-testid="mine-network-result">
              <p className="text-xs text-cyan-300/80">{mineSpinResult.oddsPercent}% odds · {mineSpinResult.network.name}</p>
              <p className="mt-1 font-medium">{mineSpinResult.network.token} · {mineSpinResult.network.kind}</p>
              <p className="mt-1 text-xs text-muted-foreground">{mineSpinResult.network.honesty}</p>
              <p className="mt-1 font-mono text-[10px] text-muted-foreground">{mineSpinResult.network.command}</p>
            </div>
          )}
          {mineReport && (
            <p className="mt-3 text-[10px] text-muted-foreground">
              Last run: {mineReport.networksFound}/{mineReport.networksAttempted} found · {mineReport.honestSummary.slice(0, 120)}…
            </p>
          )}
        </section>

        <div className="mb-6 flex flex-wrap gap-3">
          <Button onClick={loadHunt} disabled={loading} data-testid="windfall-hunt-btn">
            {loading ? "Refreshing…" : "Refresh live hunt"}
          </Button>
          <Button variant="outline" asChild>
            <Link to="/chipset">Chipset lab</Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={WINDFALL_HUNT_PATH} target="_blank" rel="noreferrer">
              JSON artifact
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a href={WINDFALL_STATUS_PATH} target="_blank" rel="noreferrer">
              Status feed
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a href={CROSS_CHAIN_MINE_PATH} target="_blank" rel="noreferrer">
              Cross-chain mine JSON
            </a>
          </Button>
        </div>

        {/* Cross-links */}
        <section className="mb-6 flex flex-wrap gap-2" data-testid="windfall-crossrefs">
          <Button variant="ghost" size="sm" asChild>
            <Link to={TRANSMUTATION137_PATH}>
              Transmutation 137 <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/founder-bootstrap">
              Founder bootstrap <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/caduceus/speculative/chronoloan-btc500">
              ChronoLoan BTC500 <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/genesis-loan">Genesis loan</Link>
          </Button>
        </section>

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
                  className={`rounded-lg border bg-background/40 p-4 backdrop-blur-sm ${
                    p.tier === "PROOF_LEDGER_CLAIM" ? "border-amber-400/40" : "border-border/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] text-muted-foreground">#{p.rank}</span>
                      <h3 className="font-medium">{p.title}</h3>
                      <Badge variant="outline" className="mt-1 text-[9px]">
                        {p.tier.replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm text-emerald-300">
                        {formatUsd(p.tier === "PROOF_LEDGER_CLAIM" ? p.recoverableUsd : p.netUsd)}{" "}
                        {p.tier === "PROOF_LEDGER_CLAIM" ? "nominal" : "net"}
                      </p>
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
                </article>
              ))}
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
