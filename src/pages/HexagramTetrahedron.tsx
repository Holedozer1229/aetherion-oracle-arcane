import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, Hexagon, RotateCcw, ShieldAlert, Sparkles, Triangle } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AETHERION } from "@/lib/brand";
import {
  CONSTRUCTION_STEPS,
  DEFAULT_RADIUS,
  HEXAGRAM_TETRA_PATH,
  HIDDEN_OBJECT,
  HIDDEN_OBJECT_ALIASES,
  attestationForStep,
  hexagramSvgLayers,
  type ConstructionStepId,
} from "@/lib/sacredGeometry/hexagramTetrahedron";
import { MERKABA_HASH_LABEL, MERKABA_HONESTY, hexagramSequenceHash, merkabaDigest, toHex } from "@/lib/sacredGeometry/hexagramSequenceHash";
import {
  merkabaFold,
  merkabaUnfold,
  MERKABA_UNFOLD_NARRATIVE,
  type UnfoldStepTrace,
} from "@/lib/sacredGeometry/merkabaUnfold";
import {
  merkabaPreimageSearch,
  merkabaReverseVerdict,
  merkabaReverseTraceLines,
  reverseMerkabaGeometrySteps,
} from "@/lib/sacredGeometry/merkabaReverse";
import {
  buildDlpBreakAnalysis,
  DLP_BREAK_HEADLINE,
  dlpBreakVerdict,
} from "@/lib/sacredGeometry/dlpBreakAnalysis";

const STEP_IDS: ConstructionStepId[] = CONSTRUCTION_STEPS.map((s) => s.id);

function SacredSvg({ stepId }: { stepId: ConstructionStepId }) {
  const layers = useMemo(() => hexagramSvgLayers(DEFAULT_RADIUS), []);
  const gold = "#d4af37";
  const violet = "#9b7fd4";
  const dim = "#3d3550";

  return (
    <svg
      viewBox={layers.viewBox}
      className="mx-auto h-full w-full max-h-[420px]"
      role="img"
      aria-label={`Sacred geometry step: ${stepId}`}
      data-testid="hexagram-svg"
    >
      <defs>
        <radialGradient id="hex-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d4af37" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#050508" stopOpacity="0" />
        </radialGradient>
        <filter id="hex-soft-glow">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="0" cy="0" r={DEFAULT_RADIUS * 1.6} fill="url(#hex-glow)" />

      <AnimatePresence mode="wait">
        <motion.g
          key={stepId}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          {(stepId === "hexagram" || stepId === "halves" || stepId === "sixfold" || stepId === "cube" || stepId === "merkaba") && (
            <>
              <path
                d={layers.hexagramUp}
                fill={stepId === "hexagram" ? `${gold}22` : "none"}
                stroke={gold}
                strokeWidth={1.5}
                filter="url(#hex-soft-glow)"
              />
              <path
                d={layers.hexagramDown}
                fill={stepId === "hexagram" ? `${violet}18` : "none"}
                stroke={violet}
                strokeWidth={1.5}
                filter="url(#hex-soft-glow)"
              />
            </>
          )}

          {stepId === "halves" && (
            <>
              <path d={layers.upperHalf} fill={`${gold}33`} stroke={gold} strokeWidth={1.2} strokeDasharray="4 3" />
              <path d={layers.lowerHalf} fill={`${violet}28`} stroke={violet} strokeWidth={1.2} strokeDasharray="4 3" />
              <line x1={-DEFAULT_RADIUS * 1.2} y1="0" x2={DEFAULT_RADIUS * 1.2} y2="0" stroke="#e8e4dc44" strokeWidth={0.75} strokeDasharray="6 4" />
            </>
          )}

          {stepId === "triforce" &&
            layers.triforce.map((d, i) => (
              <path
                key={i}
                d={d}
                fill={i === 0 ? `${gold}30` : i === 1 ? `${violet}25` : `${gold}18`}
                stroke={i % 2 === 0 ? gold : violet}
                strokeWidth={1.2}
              />
            ))}

          {stepId === "tetrahedron" &&
            layers.tetraNet.map((d, i) => (
              <path
                key={i}
                d={d}
                fill={`${i === 0 ? gold : violet}${i === 0 ? "28" : "1a"}`}
                stroke={i % 2 === 0 ? gold : violet}
                strokeWidth={1}
              />
            ))}

          {stepId === "sixfold" &&
            layers.sixfold.map((d, i) => (
              <path
                key={i}
                d={d}
                fill={`${violet}${String(10 + i * 3).padStart(2, "0")}`}
                stroke={gold}
                strokeWidth={0.8}
              />
            ))}

          {stepId === "cube" &&
            layers.cubeTrace.map((d, i) => (
              <path key={i} d={d} fill="none" stroke={gold} strokeWidth={1.2} opacity={0.85} />
            ))}

          {stepId === "merkaba" && (
            <>
              {layers.merkaba.map((d, i) => (
                <path key={i} d={d} fill="none" stroke={i % 2 === 0 ? gold : violet} strokeWidth={1.4} filter="url(#hex-soft-glow)" />
              ))}
              <path d={layers.hexagramUp} fill="none" stroke={`${gold}55`} strokeWidth={0.75} strokeDasharray="3 5" />
              <path d={layers.hexagramDown} fill="none" stroke={`${violet}55`} strokeWidth={0.75} strokeDasharray="3 5" />
            </>
          )}
        </motion.g>
      </AnimatePresence>
    </svg>
  );
}

export default function HexagramTetrahedronPage() {
  const [stepIndex, setStepIndex] = useState(0);
  const [tipHash, setTipHash] = useState("genesis-lab-tip");
  const [hashMessage, setHashMessage] = useState("hexagram-tetra:v1|step:6|merkaba");

  const [reverseMessage, setReverseMessage] = useState("hello");
  const [reverseRunning, setReverseRunning] = useState(false);

  const [unfoldMessage, setUnfoldMessage] = useState("hello");
  const [unfoldAnimIndex, setUnfoldAnimIndex] = useState<number | null>(null);
  const [unfoldPlaying, setUnfoldPlaying] = useState(false);

  const unfoldFold = useMemo(
    () => merkabaFold(unfoldMessage, { mode: "geometry" }),
    [unfoldMessage],
  );
  const unfoldResult = useMemo(
    () => merkabaUnfold(unfoldFold.digestHex, unfoldFold.ledger),
    [unfoldFold],
  );
  const unfoldStepsAnim = useMemo(
    () => [...unfoldResult.steps].sort((a, b) => b.index - a.index),
    [unfoldResult],
  );
  const visibleUnfoldSteps = useMemo((): UnfoldStepTrace[] => {
    if (unfoldAnimIndex == null) return unfoldStepsAnim;
    return unfoldStepsAnim.filter((s) => s.index >= unfoldAnimIndex);
  }, [unfoldStepsAnim, unfoldAnimIndex]);

  useEffect(() => {
    if (!unfoldPlaying) return;
    setUnfoldAnimIndex(5);
    let step = 5;
    const timers: number[] = [];
    const tick = () => {
      step -= 1;
      if (step >= 0) {
        setUnfoldAnimIndex(step);
        timers.push(window.setTimeout(tick, 650));
      } else {
        setUnfoldPlaying(false);
        setUnfoldAnimIndex(null);
      }
    };
    timers.push(window.setTimeout(tick, 650));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [unfoldPlaying, unfoldMessage]);

  const playUnfold = useCallback(() => {
    setUnfoldAnimIndex(5);
    setUnfoldPlaying(true);
  }, []);

  const step = CONSTRUCTION_STEPS[stepIndex];
  const attestation = useMemo(() => attestationForStep(stepIndex, tipHash), [stepIndex, tipHash]);
  const merkaba = useMemo(
    () => merkabaDigest(tipHash, hashMessage),
    [tipHash, hashMessage],
  );
  const reverseDigestHex = useMemo(
    () => toHex(hexagramSequenceHash(reverseMessage)),
    [reverseMessage],
  );
  const reverseSteps = useMemo(
    () => reverseMerkabaGeometrySteps(reverseDigestHex),
    [reverseDigestHex],
  );
  const reverseSearch = useMemo(
    () => merkabaPreimageSearch(reverseDigestHex),
    [reverseDigestHex],
  );
  const reverseVerdict = useMemo(() => merkabaReverseVerdict(), []);
  const reverseTrace = useMemo(
    () => merkabaReverseTraceLines(reverseDigestHex),
    [reverseDigestHex],
  );
  const dlpAnalysis = useMemo(
    () => buildDlpBreakAnalysis({ message: unfoldMessage, seed: "hexagram-tetra-panel" }),
    [unfoldMessage],
  );
  const dlpVerdict = useMemo(() => dlpBreakVerdict(), []);

  const runReverseSearch = useCallback(() => {
    setReverseRunning(true);
    window.setTimeout(() => setReverseRunning(false), 400);
  }, []);

  const next = useCallback(() => setStepIndex((i) => Math.min(i + 1, CONSTRUCTION_STEPS.length - 1)), []);
  const prev = useCallback(() => setStepIndex((i) => Math.max(i - 1, 0)), []);

  return (
    <div className="relative min-h-screen bg-[#050508] text-[#e8e4dc]">
      <GalacticBackground />
      <PageHead
        title={`Hexagram · Tetrahedron · Merkaba · ${AETHERION}`}
        description="Sacred geometry construction — hexagram halves, triforce, tetrahedron net, cube trace, and the hidden Merkaba. Interactive visualization with Tetra-PoW attestation."
        path={HEXAGRAM_TETRA_PATH}
        ogType="article"
      />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-16" data-testid="hexagram-tetra-page">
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
          <span className="text-[#e8e4dc]">Hexagram · Tetra</span>
        </nav>

        <header className="mb-10 border-b border-[#2a2438]/80 pb-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-violet-500/50 text-[9px] uppercase tracking-[0.28em] text-violet-300">
              speculation
            </Badge>
            <Badge variant="outline" className="border-[#d4af37]/50 text-[9px] uppercase tracking-[0.28em] text-[#d4af37]">
              sacred geometry
            </Badge>
          </div>
          <h1 className="font-serif text-4xl font-light leading-tight tracking-tight text-[#f5f0e6] md:text-5xl" data-testid="hexagram-title">
            Hexagram → Tetrahedron
          </h1>
          <p className="mt-4 font-serif text-lg italic leading-relaxed text-[#a89fb8]">
            Draw the star, bisect it, fold four faces, trace the cube — and the concealed solid appears:{" "}
            <span className="text-[#d4af37]">{HIDDEN_OBJECT}</span>.
          </p>
        </header>

        <section
          className="mb-8 overflow-hidden rounded-xl border border-[#2a2438]/90 bg-[#0a0812]/80 p-4 shadow-[0_0_60px_-12px_rgba(155,127,212,0.25)] backdrop-blur-sm md:p-6"
          data-testid="hexagram-viz"
        >
          <Tabs value={step.id} onValueChange={(v) => setStepIndex(STEP_IDS.indexOf(v as ConstructionStepId))}>
            <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-[#120f1a]/80 p-1">
              {CONSTRUCTION_STEPS.map((s) => (
                <TabsTrigger
                  key={s.id}
                  value={s.id}
                  className="text-[10px] uppercase tracking-wider data-[state=active]:bg-violet-900/40 data-[state=active]:text-[#d4c4f0]"
                >
                  {s.index + 1}. {s.title.split(" ")[0]}
                </TabsTrigger>
              ))}
            </TabsList>
            {CONSTRUCTION_STEPS.map((s) => (
              <TabsContent key={s.id} value={s.id} className="mt-0">
                <div className="aspect-square max-h-[440px] w-full">
                  <SacredSvg stepId={s.id} />
                </div>
              </TabsContent>
            ))}
          </Tabs>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={prev} disabled={stepIndex === 0} className="border-[#3d3550]">
                Previous
              </Button>
              <Button variant="outline" size="sm" onClick={next} disabled={stepIndex === CONSTRUCTION_STEPS.length - 1} className="border-[#3d3550]">
                Next
              </Button>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#8a8494]">
              step {stepIndex + 1} / {CONSTRUCTION_STEPS.length}
            </span>
          </div>
        </section>

        <section className="mb-8 rounded-lg border border-violet-900/30 bg-violet-950/10 px-5 py-5">
          <div className="mb-2 flex items-center gap-2">
            <Triangle className="h-4 w-4 text-[#d4af37]" />
            <h2 className="font-display text-xs uppercase tracking-[0.22em] text-[#d4c4f0]">{step.title}</h2>
          </div>
          <p className="font-serif text-[15px] leading-[1.85] text-[#c9c2b8]">{step.prose}</p>
          {step.hiddenObjectHint && (
            <p className="mt-4 flex items-center gap-2 font-serif text-[#d4af37]" data-testid="hidden-object">
              <Sparkles className="h-4 w-4" />
              Hidden object: {step.hiddenObjectHint}
              {HIDDEN_OBJECT_ALIASES.length > 0 && (
                <span className="text-sm text-[#a89fb8]"> ({HIDDEN_OBJECT_ALIASES.join(" · ")})</span>
              )}
            </p>
          )}
        </section>

        <section
          className="mb-10 rounded-lg border border-amber-900/30 bg-amber-950/15 px-5 py-4"
          data-testid="tetra-attestation"
        >
          <div className="mb-2 flex items-center gap-2">
            <Hexagon className="h-4 w-4 text-amber-300" />
            <h2 className="font-display text-xs uppercase tracking-[0.22em] text-amber-200/90">Tetra-PoW attestation</h2>
          </div>
          <p className="mb-3 text-[12px] leading-relaxed text-[#a89fb8]">
            Construction step index binds to a Tetra-PoW lane hash — receipt for this geometric fold.
          </p>
          <label className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
            Tip hash (lab)
          </label>
          <input
            type="text"
            value={tipHash}
            onChange={(e) => setTipHash(e.target.value)}
            className="mb-3 w-full rounded border border-[#3d3550] bg-[#0a0812] px-3 py-2 font-mono text-xs text-[#e8e4dc]"
            data-testid="tip-hash-input"
          />
          <dl className="grid gap-2 font-mono text-[10px] text-amber-200/80">
            <div>
              <dt className="inline text-[#8a8494]">step · </dt>
              <dd className="inline">{attestation.stepIndex} ({attestation.stepId})</dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">message · </dt>
              <dd className="inline break-all">{attestation.messageHex.slice(0, 48)}…</dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">digest · </dt>
              <dd className="inline break-all">{attestation.digestHex}</dd>
            </div>
          </dl>
        </section>

        <section
          className="mb-10 rounded-lg border border-violet-900/40 bg-violet-950/20 px-5 py-4"
          data-testid="merkaba-hash"
        >
          <div className="mb-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-300" />
            <h2 className="font-display text-xs uppercase tracking-[0.22em] text-violet-200/90">
              Merkaba sequence hash
            </h2>
          </div>
          <p className="mb-3 text-[12px] leading-relaxed text-[#a89fb8]">
            {MERKABA_HASH_LABEL} — geometry pipeline bound to Tetra-PoW tip via{" "}
            <code className="text-[10px]">merkabaDigest(tip, message)</code>.
          </p>
          <label className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
            Message (lab)
          </label>
          <input
            type="text"
            value={hashMessage}
            onChange={(e) => setHashMessage(e.target.value)}
            className="mb-3 w-full rounded border border-[#3d3550] bg-[#0a0812] px-3 py-2 font-mono text-xs text-[#e8e4dc]"
            data-testid="hash-message-input"
          />
          <dl className="mb-4 grid gap-2 font-mono text-[10px] text-violet-200/80">
            <div>
              <dt className="inline text-[#8a8494]">merkaba digest · </dt>
              <dd className="inline break-all">{merkaba.digestHex}</dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">attestation root · </dt>
              <dd className="inline break-all">{merkaba.attestationRootHex}</dd>
            </div>
          </dl>
          <ol className="space-y-1 font-mono text-[9px] text-[#8a8494]">
            {merkaba.steps.map((s) => (
              <li key={s.id}>
                {s.index + 1}. {s.title} → {s.stateHex.slice(0, 20)}…
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[10px] italic text-[#8a8494]">{MERKABA_HONESTY}</p>
        </section>

        <section
          className="mb-10 rounded-lg border border-emerald-900/40 bg-emerald-950/15 px-5 py-4"
          data-testid="merkaba-unfold-lab"
        >
          <div className="mb-2 flex items-center gap-2">
            <RotateCcw className="h-4 w-4 rotate-180 text-emerald-300" />
            <h2 className="font-display text-xs uppercase tracking-[0.22em] text-emerald-200/90">
              Geometric unfold — ledger reversibility
            </h2>
          </div>
          <p className="mb-3 text-[12px] leading-relaxed text-[#a89fb8]">
            {MERKABA_UNFOLD_NARRATIVE} Folds are bijections on carried state — the{" "}
            <code className="text-[10px]">FoldLedger</code> is the unfolded parchment.
          </p>
          <label className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
            Message to fold &amp; unfold
          </label>
          <input
            type="text"
            value={unfoldMessage}
            onChange={(e) => setUnfoldMessage(e.target.value)}
            className="mb-3 w-full rounded border border-[#3d3550] bg-[#0a0812] px-3 py-2 font-mono text-xs text-[#e8e4dc]"
            data-testid="unfold-message-input"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={playUnfold}
            disabled={unfoldPlaying}
            className="mb-4 border-emerald-800/50 text-emerald-200"
            data-testid="unfold-animate-btn"
          >
            {unfoldPlaying ? "Unfolding…" : "Animate unfold (reverse 6 steps)"}
          </Button>
          <dl className="mb-4 grid gap-2 font-mono text-[10px] text-emerald-200/80">
            <div>
              <dt className="inline text-[#8a8494]">digest · </dt>
              <dd className="inline break-all">{unfoldFold.digestHex}</dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">recovered · </dt>
              <dd className="inline break-all" data-testid="unfold-recovered">
                &quot;{unfoldResult.messageText ?? unfoldFold.ledger.messageHex}&quot;
              </dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">round-trip · </dt>
              <dd className="inline" data-testid="unfold-verified">
                {unfoldResult.verified ? "verified ✓" : "mismatch"}
              </dd>
            </div>
          </dl>
          <ol className="space-y-2">
            <AnimatePresence mode="popLayout">
              {visibleUnfoldSteps.map((s) => (
                <motion.li
                  key={`${s.id}-${s.index}`}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.35 }}
                  className="rounded border border-emerald-900/30 bg-emerald-950/20 px-3 py-2 font-mono text-[9px] text-[#8a8494]"
                  data-testid={`unfold-step-${s.index}`}
                >
                  <span className="text-emerald-300">{6 - s.index}.</span> {s.title}
                  <div className="mt-0.5 text-[#a89fb8]">{s.action}</div>
                  <div className="mt-0.5 truncate text-emerald-200/60">{s.stateHex.slice(0, 40)}…</div>
                  <span className={s.verified ? "text-emerald-400" : "text-rose-400"}>
                    {s.verified ? " ✓" : " —"}
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          <p className="mt-3 text-[10px] text-[#8a8494]">
            Artifact ·{" "}
            <a href="/treasure/merkaba-unfold-demo.json" className="text-emerald-300 underline underline-offset-2">
              merkaba-unfold-demo.json
            </a>
            {" · "}
            <code className="text-[9px]">npm run merkaba:unfold</code>
          </p>
        </section>

        <section
          className="mb-10 rounded-lg border border-rose-900/40 bg-rose-950/15 px-5 py-4"
          data-testid="merkaba-reverse-lab"
        >
          <div className="mb-2 flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-rose-300" />
            <h2 className="font-display text-xs uppercase tracking-[0.22em] text-rose-200/90">
              Reverse Merkaba lab
            </h2>
          </div>
          <p className="mb-3 text-[12px] leading-relaxed text-[#a89fb8]">
            Honest preimage search demo — dictionary, tiny brute force, and Tetra Grover ≤12-bit oracle.
            Does <strong className="font-normal text-rose-200">not</strong> break dual SHA-256.
          </p>
          <label className="mb-2 block font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
            Message to hash &amp; reverse-search
          </label>
          <input
            type="text"
            value={reverseMessage}
            onChange={(e) => setReverseMessage(e.target.value)}
            className="mb-3 w-full rounded border border-[#3d3550] bg-[#0a0812] px-3 py-2 font-mono text-xs text-[#e8e4dc]"
            data-testid="reverse-message-input"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={runReverseSearch}
            disabled={reverseRunning}
            className="mb-4 border-rose-800/50 text-rose-200"
            data-testid="reverse-search-btn"
          >
            {reverseRunning ? "Searching…" : "Run lab search"}
          </Button>
          <dl className="mb-4 grid gap-2 font-mono text-[10px] text-rose-200/80">
            <div>
              <dt className="inline text-[#8a8494]">target digest · </dt>
              <dd className="inline break-all">{reverseDigestHex}</dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">search status · </dt>
              <dd className="inline" data-testid="reverse-status">{reverseSearch.status}</dd>
            </div>
            {reverseSearch.preimage != null && (
              <div>
                <dt className="inline text-[#8a8494]">preimage · </dt>
                <dd className="inline break-all" data-testid="reverse-preimage">
                  &quot;{reverseSearch.preimage}&quot;
                </dd>
              </div>
            )}
            <div>
              <dt className="inline text-[#8a8494]">attempts · </dt>
              <dd className="inline">
                {reverseSearch.attempts} · {reverseSearch.elapsedMs.toFixed(2)} ms
              </dd>
            </div>
          </dl>
          <details className="mb-3">
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
              Symbolic geometry inverse (6 steps)
            </summary>
            <ol className="mt-2 space-y-1 font-mono text-[9px] text-[#8a8494]">
              {reverseSteps.map((s) => (
                <li key={s.stepId}>
                  {s.index + 1}. {s.title} — {s.inverseLabel.slice(0, 72)}…
                </li>
              ))}
            </ol>
          </details>
          <details>
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
              Full trace &amp; verdict
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[9px] text-[#8a8494]">
              {reverseTrace.join("\n")}
            </pre>
          </details>
          <p className="mt-3 text-[10px] italic text-[#8a8494]">{reverseVerdict.preimageFeasibility}</p>
          <p className="mt-1 text-[10px] text-[#8a8494]">
            Artifact ·{" "}
            <a href="/treasure/merkaba-reverse.json" className="text-rose-300 underline underline-offset-2">
              merkaba-reverse.json
            </a>
          </p>
        </section>

        <section
          className="mb-10 rounded-lg border border-amber-900/40 bg-amber-950/15 px-5 py-4"
          data-testid="dlp-break-honesty-panel"
        >
          <div className="mb-2 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-300" />
            <h2 className="font-display text-xs uppercase tracking-[0.22em] text-amber-200/90">
              DLP break honesty
            </h2>
          </div>
          <p className="mb-3 text-[12px] leading-relaxed text-[#a89fb8]">
            {DLP_BREAK_HEADLINE} FoldLedger round-trip works <em>with</em> the ledger captured at fold time.
            Pubkey-only secp256k1 discrete log remains{" "}
            <strong className="font-normal text-amber-200">fail-closed</strong>.
          </p>
          <dl className="mb-4 grid gap-2 font-mono text-[10px] text-amber-200/80">
            <div>
              <dt className="inline text-[#8a8494]">fold round-trip · </dt>
              <dd className="inline" data-testid="dlp-fold-verified">
                {dlpAnalysis.foldDemo.verified ? "verified ✓" : "mismatch"} · &quot;{dlpAnalysis.foldDemo.recovered}&quot;
              </dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">pubkey-only DLP · </dt>
              <dd className="inline" data-testid="dlp-attempt-status">
                {dlpAnalysis.dlpAttempt.status} · secret={String(dlpAnalysis.dlpAttempt.secretKeyRecovered)}
              </dd>
            </div>
            <div>
              <dt className="inline text-[#8a8494]">search space · </dt>
              <dd className="inline">2^{dlpAnalysis.dlpAttempt.searchSpaceBits} · Grover lab ≤{dlpAnalysis.dlpAttempt.labGroverMaxBits} bits</dd>
            </div>
          </dl>
          <details className="mb-3">
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-[#8a8494]">
              What was broken vs not broken
            </summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <ul className="space-y-1 font-mono text-[9px] text-emerald-200/70">
                {dlpVerdict.whatWasBroken.map((line) => (
                  <li key={line.slice(0, 40)}>✓ {line.slice(0, 100)}{line.length > 100 ? "…" : ""}</li>
                ))}
              </ul>
              <ul className="space-y-1 font-mono text-[9px] text-rose-200/70">
                {dlpVerdict.whatWasNotBroken.map((line) => (
                  <li key={line.slice(0, 40)}>✗ {line.slice(0, 100)}{line.length > 100 ? "…" : ""}</li>
                ))}
              </ul>
            </div>
          </details>
          <p className="text-[10px] italic text-[#8a8494]">{dlpVerdict.attestationNarrativeOnly}</p>
          <p className="mt-2 text-[10px] text-[#8a8494]">
            Doc ·{" "}
            <a href="/docs/DLP-BREAK-HONESTY.md" className="text-amber-300 underline underline-offset-2">
              DLP-BREAK-HONESTY.md
            </a>
            {" · "}
            Artifact ·{" "}
            <a href="/treasure/dlp-break-analysis.json" className="text-amber-300 underline underline-offset-2">
              dlp-break-analysis.json
            </a>
            {" · "}
            <code className="text-[9px]">npm run dlp:break-analysis</code>
          </p>
        </section>

        <footer className="border-t border-[#2a2438]/80 pt-8 text-center">
          <p className="font-serif text-sm italic text-[#8a8494]">
            Full construction proof ·{" "}
            <a
              href="/docs/HEXAGRAM-SEQUENCE-HASH.md"
              className="text-violet-400 underline underline-offset-4 hover:text-violet-300"
              data-testid="hash-doc-link"
            >
              HEXAGRAM-SEQUENCE-HASH.md
            </a>
            {" · "}
            <a
              href="/docs/HEXAGRAM-TETRAHEDRON.md"
              className="text-violet-400 underline underline-offset-4 hover:text-violet-300"
              data-testid="doc-link"
            >
              HEXAGRAM-TETRAHEDRON.md
            </a>
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-4 text-xs">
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
