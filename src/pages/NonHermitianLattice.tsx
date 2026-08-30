// /lattice/nh — non-Hermitian lattice lab.
// Static poster paints first; interactive canvases opt-in (no main-thread tax on load).
import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { Atom, ArrowRight, ChevronRight, Play } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const NHLatticeLab = lazy(() => import("@/components/NHLatticeLab"));

const SITE = "https://www.excaliburcrypto.com";
const POSTER = "/physics/nh-lattice-poster.webp";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "LearningResource",
  name: "Non-Hermitian Lattice Lab",
  description:
    "Interactive non-Hermitian topological physics: the non-reciprocal SSH model, the Hatano-Nelson skin effect, PT-symmetric exceptional points, and eigenvalue braiding — computed analytically in the browser on demand.",
  url: `${SITE}/lattice/nh`,
  educationalLevel: "advanced",
  learningResourceType: "interactive simulation",
  image: `${SITE}${POSTER}`,
};

export default function NonHermitianLattice() {
  const [live, setLive] = useState(false);

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground mode="lite" />
      <PageHead
        title="Non-Hermitian Lattice Lab — Skin Effect & Exceptional Points | Aetherion"
        description="An interactive lab for non-Hermitian topological physics: non-reciprocal SSH bands, the Hatano-Nelson skin effect, PT-symmetric exceptional points, and eigenvalue braiding. Poster-first; live canvases on demand."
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
            <Atom className="mr-1 h-3 w-3" /> Poster-first · analytic · on-demand
          </Badge>
          <h1 className="font-display text-3xl uppercase tracking-widest sm:text-5xl">
            Non-Hermitian <span className="gradient-neon-text">Lattice Lab</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            When a lattice can gain and lose energy — or hop more easily one way than
            the other — its Hamiltonian stops being Hermitian. Energies go complex,
            bulk states pile at an edge, and bands fuse at exceptional points.
          </p>
        </header>

        {/* Static figure — instant paint, no canvas / no nhLattice JS until opted in */}
        {!live && (
          <figure className="mb-8 overflow-hidden rounded-sm border border-amber-500/30 bg-black/40">
            <img
              src={POSTER}
              alt="Non-Hermitian condensed matter panels: NH-SSH bands, Hatano-Nelson skin effect, exceptional points, phase diagram, IPR"
              width={1600}
              height={1423}
              decoding="async"
              fetchPriority="high"
              className="h-auto w-full"
            />
            <figcaption className="flex flex-col items-center gap-3 border-t border-amber-500/20 px-4 py-4 text-center sm:flex-row sm:justify-between">
              <p className="text-[11px] text-muted-foreground">
                Reference panels a–i · SSH · Hatano-Nelson · EP braiding
              </p>
              <Button
                type="button"
                size="sm"
                className="gap-1.5 font-display text-[10px] uppercase tracking-widest"
                onClick={() => setLive(true)}
              >
                <Play className="h-3.5 w-3.5" />
                Compute live
              </Button>
            </figcaption>
          </figure>
        )}

        {live && (
          <Suspense
            fallback={
              <div className="mb-8 h-64 animate-pulse rounded-sm border border-amber-500/20 bg-amber-500/5" />
            }
          >
            <NHLatticeLab />
          </Suspense>
        )}

        <article className="mt-10 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="mb-2 font-display text-xl uppercase tracking-widest text-amber-200">The non-reciprocal SSH chain</h2>
            <p>
              The SSH model is a dimerized chain: strong bond <span className="font-mono text-foreground">t₁</span> inside a
              cell, weak bond <span className="font-mono text-foreground">t₂</span> between cells. Non-reciprocity{" "}
              <span className="font-mono text-foreground">γ</span> lifts bands off the real axis; a region of the phase
              diagram becomes PT-broken.
            </p>
          </section>
          <section>
            <h2 className="mb-2 font-display text-xl uppercase tracking-widest text-amber-200">The Hatano-Nelson skin effect</h2>
            <p>
              Asymmetric hopping collapses the PBC ellipse onto a real OBC line and piles every eigenstate at one edge —
              non-Hermitian bulk-boundary correspondence driven by winding number.
            </p>
          </section>
          <section>
            <h2 className="mb-2 font-display text-xl uppercase tracking-widest text-amber-200">Exceptional points</h2>
            <p>
              At an EP eigenvalues <em>and</em> eigenvectors merge. Encircling the EP braids the two sheets — closed-form
              in the browser, no solver.
            </p>
          </section>
        </article>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/token/lattice">
              Fair lattice <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/">Home</Link>
          </Button>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
