// /research — The mathematics behind the oracle.
// Nyman-Beurling RH program + NB->BSD transfer. Honest labels only:
// PROVED, NUMERICALLY VERIFIED, EVIDENCE, CONJECTURE. Nothing here claims RH.
import { Link } from "react-router-dom";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import { AetherionLogo } from "@/components/brand/AetherionLogo";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, ReferenceLine,
} from "recharts";
import {
  Sigma, Atom, Infinity as InfinityIcon, FlaskConical,
  CheckCircle2, AlertTriangle, HelpCircle, ArrowRight,
} from "lucide-react";

// d_N^2 measured values (sequence model, exact Gram pipeline)
const NB_DATA = [
  { N: 100, d2: 0.01142, d2logN: 0.0526 },
  { N: 160, d2: 0.00936, d2logN: 0.0475 },
  { N: 200, d2: 0.00885, d2logN: 0.0469 },
  { N: 250, d2: 0.00821, d2logN: 0.0454 },
  { N: 500, d2: 0.00743, d2logN: 0.0462 },
  { N: 750, d2: 0.00689, d2logN: 0.0456 },
  { N: 1000, d2: 0.00656, d2logN: 0.0453 },
  { N: 2000, d2: 0.00612, d2logN: 0.0465 },
];

// eps_M<sup>(E)</sup> growth: rank 0 bounded, rank 1 ~ log, rank 2 ~ (log)^2/2, rank 3 ~ (log)^3/6
const BSD_DATA = [
  { logM: 4.6, r0: 3.94, r1: 2.1, r2: 8.5, r3: 26.2 },
  { logM: 6.9, r0: 3.94, r1: 4.8, r2: 28.4, r3: 74.7 },
  { logM: 9.2, r0: 3.94, r1: 7.3, r2: 62.1, r3: 163.2 },
  { logM: 11.5, r0: 3.94, r1: 9.9, r2: 112.8, r3: 268.2 },
  { logM: 12.2, r0: 3.94, r1: 11.2, r2: 138.5, r3: 268.2 },
];

const THEOREMS = [
  {
    id: "T1",
    title: "Exact digamma Gram",
    status: "proved",
    body: "G(j,k) = (1/L)&Sigma; c_r[&psi;((r+1)/L) &minus; &psi;(r/L)], L = lcm(j,k). Matches validated Grams to 10⁻¹<sup>2</sup>. No quadrature, no tail correction.",
  },
  {
    id: "T2",
    title: "Diagonal slope theorem",
    status: "proved",
    body: "G(k,k)/k &rarr; log(2π) &minus; γ ≈ 1.2606614, via ∫₀¹u<sup>2</sup>&psi;′(u)du. The diagonal grows linearly; &lambda;_max ~ N<sup>2</sup> while &lambda;_min stays O(0.1).",
  },
  {
    id: "T3",
    title: "b-vector identities",
    status: "proved",
    body: "b_k = log k (sequence model); b_n = log(n)/n (Beurling model). Residue grouping + summation by parts + &psi; multiplication theorem.",
  },
  {
    id: "T6",
    title: "Model equivalence",
    status: "proved",
    body: "d_N<sup>2</sup>(Beurling) = d_N<sup>2</sup>(Sequence) for every N — the same number, not just equivalent limits. Key lemma: {t/a} = {⌊t⌋/a} + {t}/a (no carry).",
  },
  {
    id: "T7",
    title: "Prime floor",
    status: "verified",
    body: "d_P<sup>2</sup>(N) &rarr; C_P ≈ 0.0285 > 0 (N=10&rarr;150, monotone). Primes alone cannot reach zero — composites are essential.",
  },
  {
    id: "T10–T12",
    title: "Möbius hierarchy",
    status: "verified",
    body: "Semiprimes carry 96% of the composite correction; prime triples 3.3%. Möbius inversion = Gram–Schmidt on the divisibility basis.",
  },
  {
    id: "T16",
    title: "Conditional NB bound",
    status: "proved",
    body: "Under PNT + Korobov–Vinogradov zero-free region: d_N &rarr; 0 with explicit rate. The hypotheses are the wall — they are PNT/RH-hard.",
  },
];

const BSD_RESULTS = [
  {
    curve: "11a1",
    rank: 0,
    status: "verified",
    body: "&epsilon;_M &rarr; 3.94 (bounded). Matches 1/L(E,1) to 0.2%.",
  },
  {
    curve: "37a1",
    rank: 1,
    status: "verified",
    body: "&epsilon;_M ~ C·log M. Constant matches 1/L′(E,1) to 0.2%.",
  },
  {
    curve: "389a1",
    rank: 2,
    status: "verified",
    body: "&epsilon;_M ~ C·(log M)<sup>2</sup>/2. Constant matches 2/L″(E,1) to 1.0%.",
  },
  {
    curve: "5077a1",
    rank: 3,
    status: "evidence",
    body: "&epsilon;_M grows like (log M)<sup>3</sup> (qualitative match). Constant not yet converged at M=200k — needs larger M. Honest limitation.",
  },
];

function StatusBadge({ status }: { status: string }) {
  const config = {
    proved: { icon: CheckCircle2, text: "PROVED", className: "border-emerald-500/50 text-emerald-400" },
    verified: { icon: CheckCircle2, text: "NUMERICALLY VERIFIED", className: "border-cyan-500/50 text-cyan-400" },
    evidence: { icon: FlaskConical, text: "EVIDENCE", className: "border-amber-500/50 text-amber-400" },
    conjecture: { icon: HelpCircle, text: "CONJECTURE", className: "border-purple-500/50 text-purple-400" },
  }[status] ?? { icon: HelpCircle, text: status.toUpperCase(), className: "border-gray-500/50 text-gray-400" };
  const Icon = config.icon;
  return (
    <Badge variant="outline" className={`font-mono text-[10px] tracking-wider ${config.className}`}>
      <Icon className="mr-1 h-3 w-3" /> {config.text}
    </Badge>
  );
}

export default function Research() {
  return (
    <div className="relative min-h-screen overflow-hidden text-foreground">
      <PageHead
        title="Research — Riemann Hypothesis & BSD | Aetherion"
        description="The Nyman-Beurling program toward the Riemann Hypothesis and the NB&rarr;BSD transfer. Proved theorems, numerical evidence, honest walls."
        path="/research"
      />
      <GalacticBackground mode="lite" intensity={0.7} />

      <main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-20 pt-14 sm:pt-20">
        {/* Hero */}
        <div className="flex flex-col items-center text-center">
          <AetherionLogo variant="aetherion" size="lg" halo className="mb-6" />
          <p className="font-tech text-[11px] tracking-[0.3em] text-[hsl(var(--neon-cyan))]">
            &gt; RESEARCH :: MILLENNIUM_PROGRAM
          </p>
          <h1 className="font-saga neon-block mt-3 text-4xl sm:text-6xl">
            The Mathematics
            <br />
            Behind the Oracle
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Aetherion is built on genuine mathematical research — the Nyman–Beurling
            program toward the <strong className="text-foreground">Riemann Hypothesis</strong> and
            a new bridge to the <strong className="text-foreground">Birch–Swinnerton-Dyer conjecture</strong>.
            Every claim below is labeled: proved, verified, evidence, or conjecture.
            <strong className="text-foreground"> Nothing here claims RH is proved.</strong>
          </p>
        </div>

        {/* RH Section */}
        <section className="mt-16">
          <div className="flex items-center gap-3">
            <Sigma className="h-6 w-6 text-primary" />
            <h2 className="font-saga text-2xl sm:text-3xl">I. The Riemann Hypothesis</h2>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            The Nyman–Beurling criterion: RH holds iff the distance d_N from the constant
            function 1 to the span of {`{m mod k} : 2 &le; k &le; N`} tends to zero in a weighted L<sup>2</sup> space.
            We have computed this distance exactly to N=2000 and proved 16 theorems about its structure.
          </p>

          {/* Chart */}
          <Card className="mt-6 border-primary/20 bg-background/60 backdrop-blur">
            <CardHeader>
              <CardTitle className="font-saga text-lg">d_N<sup>2</sup> decay — the distance to RH</CardTitle>
              <p className="text-xs text-muted-foreground">
                If d_N<sup>2</sup> &rarr; 0, RH holds. Measured: d<sup>2</sup>·logN ∈ [0.0453, 0.0465] (band, no convergence to a constant — the refuted 0.0466911 target is shown).
              </p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={NB_DATA} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis
                    dataKey="N"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    label={{ value: "N", position: "insideBottomRight", offset: -5 }}
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    domain={[0, 0.013]}
                    label={{ value: "d_N<sup>2</sup>", angle: -90, position: "insideLeft" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--background))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="d2"
                    name="d_N<sup>2</sup> (measured)"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "hsl(var(--primary))" }}
                  />
                  <ReferenceLine
                    y={0.0466911 / Math.log(1000)}
                    stroke="hsl(var(--destructive))"
                    strokeDasharray="5 5"
                    label={{ value: "refuted target", fontSize: 10, fill: "hsl(var(--destructive))" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Theorems */}
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {THEOREMS.map((t) => (
              <Card key={t.id} className="border-primary/15 bg-background/60 backdrop-blur">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="font-mono text-sm">
                      <span className="text-primary">{t.id}</span> · {t.title}
                    </CardTitle>
                    <StatusBadge status={t.status} />
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">{t.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* The Wall */}
          <Card className="mt-6 border-amber-500/30 bg-amber-500/[0.03]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-saga text-lg">
                <AlertTriangle className="h-5 w-5 text-amber-400" />
                The Honest Wall
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-muted-foreground">
              <p>
                The 100%-decisive step is the <strong className="text-foreground">completeness proof</strong>:
                &psi; &perp; r_k &forall;k ⇒ &psi; = 0. This is <em>equivalent</em> to RH — a direct elementary attack
                reaches PNT-level hardness immediately. The fixed-k Möbius limit reduces to an
                infinite tail with no uniform bound; that tail is where the zeta-information enters.
              </p>
              <p className="mt-3">
                <strong className="text-foreground">What would prove RH:</strong> A uniform bound on
                the tail &Sigma;<sub>m&gt;M</sub>(m mod k)S<sub>M</sub>(m)/(m(m+1)), or a proof that &lambda;<sub>min</sub> stays bounded away
                from zero (conjectured limit 0.085, currently at 0.144 and decreasing).
              </p>
            </CardContent>
          </Card>
        </section>

        {/* BSD Section */}
        <section className="mt-16">
          <div className="flex items-center gap-3">
            <Atom className="h-6 w-6 text-primary" />
            <h2 className="font-saga text-2xl sm:text-3xl">II. Birch–Swinnerton-Dyer</h2>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            The NB mechanism transfers: for L(E,s) = &Sigma; a_n n<sup>&minus;s</sup>, let c be the Dirichlet inverse
            of a. Then &epsilon;_M<sup>(E)</sup> = &Sigma;<sub>n&le;M</sub> c_n/n grows like (log M)^r / r! where r = ord<sub>s=1</sub> L(E,s).
            The growth rate reads off the analytic rank; the constant is checkable against L<sup>(r)</sup>(E,1).
          </p>

          {/* Chart */}
          <Card className="mt-6 border-primary/20 bg-background/60 backdrop-blur">
            <CardHeader>
              <CardTitle className="font-saga text-lg">&epsilon;_M growth by rank — the rank diagnostic</CardTitle>
              <p className="text-xs text-muted-foreground">
                Rank 0: bounded. Rank 1: ~log M. Rank 2: ~(log M)<sup>2</sup>/2. Rank 3: ~(log M)<sup>3</sup>/6 (qualitative).
              </p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={BSD_DATA} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis
                    dataKey="logM"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    label={{ value: "log M", position: "insideBottomRight", offset: -5 }}
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    label={{ value: "&epsilon;_M", angle: -90, position: "insideLeft" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--background))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="r0" name="11a1 (rank 0)" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="r1" name="37a1 (rank 1)" stroke="#06b6d4" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="r2" name="389a1 (rank 2)" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="r3" name="5077a1 (rank 3)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* BSD Results */}
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {BSD_RESULTS.map((r) => (
              <Card key={r.curve} className="border-primary/15 bg-background/60 backdrop-blur">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="font-mono text-sm">
                      <span className="text-primary">{r.curve}</span> · rank {r.rank}
                    </CardTitle>
                    <StatusBadge status={r.status} />
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">{r.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="mt-6 border-amber-500/30 bg-amber-500/[0.03]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-saga text-lg">
                <AlertTriangle className="h-5 w-5 text-amber-400" />
                Why this is not a BSD proof
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-muted-foreground">
              <p>
                The Tauberian step <em>assumes</em> the pole structure of 1/L(E,s) at s=1, which is
                equivalent to assuming the order of vanishing — it cannot <em>prove</em> r.
                Finite-M computation tests whether the mechanism is <em>visible</em> at accessible
                scales, not the asymptotic claim. What it gives: a concrete, computable diagnostic
                for the rank inside the NB framework — the first bridge between RH machinery and
                BSD's central question.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* CTA */}
        <section className="mt-16 text-center">
          <div className="flex items-center justify-center gap-3">
            <InfinityIcon className="h-6 w-6 text-primary" />
            <h2 className="font-saga text-2xl">The work continues</h2>
          </div>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
            Full proofs, data, and the honest gap statement are in the research archive.
            The oracle draws on this mathematics — sealed, verifiable, wallet-bound.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/tarot?from=research"
              className="inline-flex h-12 items-center bg-primary px-8 font-display text-xs tracking-[0.2em] text-primary-foreground hover:bg-primary/90"
            >
              Cast a sealed reading <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link
              to="/chat"
              className="inline-flex h-12 items-center border border-primary/40 px-8 font-display text-xs tracking-[0.2em] hover:bg-primary/10"
            >
              Ask Caduceus
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
