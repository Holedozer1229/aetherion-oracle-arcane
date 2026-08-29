// /lattice/nh — interactive non-Hermitian lattice lab.
// NH-SSH bands, Hatano-Nelson skin effect, PT exceptional points, EP braiding.
// All computed analytically in the browser. Presentational physics — no funds.
import { Link } from "react-router-dom";
import { Atom, ArrowRight, ChevronRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import NHLatticeLab from "@/components/NHLatticeLab";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const SITE = "https://aetherion-oracle.com";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "LearningResource",
  name: "Non-Hermitian Lattice Lab",
  description:
    "Interactive non-Hermitian topological physics: the non-reciprocal SSH model, the Hatano-Nelson skin effect, PT-symmetric exceptional points, and eigenvalue braiding — all computed analytically in the browser.",
  url: `${SITE}/lattice/nh`,
  educationalLevel: "advanced",
  learningResourceType: "interactive simulation",
};

export default function NonHermitianLattice() {
  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title="Non-Hermitian Lattice Lab — Skin Effect & Exceptional Points | Aetherion"
        description="An interactive lab for non-Hermitian topological physics: non-reciprocal SSH bands, the Hatano-Nelson skin effect, PT-symmetric exceptional points, and eigenvalue braiding. Drag the sliders and watch the spectra go complex."
        path="/lattice/nh"
        ogType="article"
        jsonLd={jsonLd}
      />

      <main className="relative z-10 mx-auto max-w-4xl px-4 py-10 sm:py-16">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Aetherion</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Non-Hermitian lattice</span>
        </nav>

        <header className="mb-8 text-center">
          <Badge variant="outline" className="mb-3 border-amber-300/40 text-amber-200">
            <Atom className="mr-1 h-3 w-3" /> Interactive · analytic · 60fps
          </Badge>
          <h1 className="font-display text-3xl uppercase tracking-widest sm:text-5xl">
            Non-Hermitian <span className="gradient-neon-text">Lattice Lab</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            When a lattice can gain and lose energy — or hop more easily one way than
            the other — its Hamiltonian stops being Hermitian and the rules bend.
            Energies go complex, every bulk state can pile up at an edge, and two
            bands can fuse at a single point. Drag the sliders; the spectra respond live.
          </p>
        </header>

        <NHLatticeLab />

        <article className="mt-10 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="mb-2 font-display text-xl uppercase tracking-widest text-amber-200">The non-reciprocal SSH chain</h2>
            <p>
              The SSH model is a dimerized chain: strong bond <span className="font-mono text-foreground">t₁</span> inside a
              cell, weak bond <span className="font-mono text-foreground">t₂</span> between cells (or vice-versa). When
              <span className="font-mono text-foreground"> t₂ &gt; t₁</span> the chain is topological and carries protected
              zero-energy edge states. Add non-reciprocity <span className="font-mono text-foreground">γ</span> — hopping
              right ≠ hopping left — and the two Bloch factors <span className="font-mono text-foreground">a(k)</span> and
              <span className="font-mono text-foreground"> b(k)</span> stop being conjugates. The bands
              <span className="font-mono text-foreground"> E±(k) = ±√(a·b)</span> lift off the real axis, and a whole
              region of the phase diagram becomes PT-broken.
            </p>
          </section>
          <section>
            <h2 className="mb-2 font-display text-xl uppercase tracking-widest text-amber-200">The Hatano-Nelson skin effect</h2>
            <p>
              A single band with asymmetric hopping (<span className="font-mono text-foreground">t_R = t + γ/2</span>,
              <span className="font-mono text-foreground"> t_L = t − γ/2</span>) does something startling: under periodic
              boundaries its spectrum is a complex ellipse that <em>winds</em> around the interior, but the moment you cut the
              ring open, all N eigenvalues collapse onto the real line and every eigenstate piles up at one edge. That nonzero
              winding number is the topological invariant that <em>predicts</em> the skin effect — the sharpest example of
              non-Hermitian bulk-boundary correspondence.
            </p>
          </section>
          <section>
            <h2 className="mb-2 font-display text-xl uppercase tracking-widest text-amber-200">Exceptional points</h2>
            <p>
              At an exceptional point two eigenvalues <em>and</em> their eigenvectors merge — a degeneracy with no Hermitian
              analogue. The PT dimer <span className="font-mono text-foreground">H = [[iγ, κ], [κ, −iγ]]</span> has
              <span className="font-mono text-foreground"> E± = ±√(κ² − γ²)</span>: real and PT-symmetric below the EP,
              purely imaginary above it, fused at <span className="font-mono text-foreground">γ = κ</span>. Encircle that
              point in parameter space and the two eigenvalues <em>swap</em> — a topological braid you can watch loop in the
              last panel.
            </p>
          </section>
          <p className="text-foreground/70">
            Every curve here is a closed-form evaluation — no solver, no fitted data, nothing to send anywhere. Just the
            mathematics of open quantum lattices, drawn as fast as you can move a slider.
          </p>
        </article>

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          <Button asChild size="lg" className="bg-amber-500 text-black hover:bg-amber-400">
            <Link to="/lattice/caduceus">Quantum Caduceus</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/lattice/loop">Regal Loop</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/lattice/force">Force Oracle</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
