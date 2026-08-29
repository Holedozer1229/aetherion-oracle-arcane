// /token/skynt — Ethereum leg of the Aetherion cross-chain lattice.
// Static, presentational, SEO-tuned. No wallet, no RPC.
import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, Droplets, Link2, ShieldCheck } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const SITE = "https://www.excaliburcrypto.com";

const FACTS = [
  { k: "Chain", v: "Ethereum mainnet" },
  { k: "Standard", v: "ERC-20" },
  { k: "Primary venue", v: "SKYNT / WETH pair" },
  { k: "Role", v: "Reference price anchor for the lattice" },
  { k: "Bridge", v: "URUU over zkSync → Solana wURUU" },
];

const FAQS = [
  {
    q: "What is SKYNT?",
    a: "SKYNT is the Ethereum-side ERC-20 leg of the Aetherion cross-chain lattice. Its WETH pair carries the deepest pool, so it acts as the reference price surface that the Solana wURUU bonding curve reads against.",
  },
  {
    q: "How does SKYNT relate to ATART and AETX?",
    a: "ATART and AETX are BRC-20 receipts inscribed on Bitcoin — they record divinatory practice. SKYNT is a liquidity leg, not a receipt. The three meet at the wURUU bonding curve on Solana, where WETH-side depth and the BRC-20 reading bonus are both priced.",
  },
  {
    q: "Is SKYNT an investment?",
    a: "No. Aetherion makes no price, revenue, or return claims. The lattice pages are documentation of how the liquidity legs are wired, not an offer or solicitation.",
  },
  {
    q: "How does the bridge work?",
    a: "The URUU token is live on zkSync Era. Any wrap into Solana wURUU is opt-in and not live. The custom bonding curve on /token/lattice is a calculator. See /token/uruu.",
  },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Tokenomics", item: `${SITE}/tokenomics` },
      { "@type": "ListItem", position: 3, name: "SKYNT", item: `${SITE}/token/skynt` },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
];

export default function TokenSkynt() {
  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title="SKYNT — Ethereum ERC-20 Leg of the Aetherion Lattice"
        description="SKYNT is the Ethereum ERC-20 leg of Aetherion's cross-chain lattice: WETH pair depth anchors the reference price bridged by URUU over zkSync to Solana wURUU."
        path="/token/skynt"
        ogType="article"
        jsonLd={jsonLd}
      />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-20">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Aetherion</Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/tokenomics" className="hover:text-foreground">Tokenomics</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">SKYNT</span>
        </nav>

        <header className="mb-10">
          <Badge variant="outline" className="mb-4 text-[10px] uppercase tracking-widest">
            Ethereum · ERC-20
          </Badge>
          <h1 className="mb-4 font-display text-4xl uppercase tracking-widest gradient-neon-text md:text-5xl">
            SKYNT
          </h1>
          <p className="text-lg text-muted-foreground">
            The Ethereum leg of the Aetherion lattice. The SKYNT/WETH pair
            carries the deepest pool in the system, which is why it sets the
            reference price the rest of the lattice reads against.
          </p>
        </header>

        <Card className="mb-10 bg-card/60 backdrop-blur-sm">
          <CardContent className="p-5">
            <dl className="divide-y divide-border text-sm">
              {FACTS.map((f) => (
                <div key={f.k} className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">{f.k}</dt>
                  <dd className="text-right font-mono text-xs md:text-sm">{f.v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <article className="space-y-10">
          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-2xl uppercase tracking-widest text-primary">
              <Droplets className="h-5 w-5" /> Why the WETH pair matters
            </h2>
            <p className="mb-3 text-sm leading-relaxed text-foreground/90 md:text-base">
              A bonding curve is only as honest as the price it references.
              The SKYNT/WETH pool is the deepest venue in the lattice, so its
              mid-price is the least manipulable signal available. It is the
              floor P₀ of the{" "}
              <Link to="/token/lattice" className="text-primary hover:underline">custom bonding curve</Link>
              {" "}on Solana, which quotes{" "}
              <span className="font-mono text-sm">P(s) = P₀ (1 + s/S)ⁿ</span>
              {" "}rather than inventing its own starting price.
            </p>
            <p className="text-sm leading-relaxed text-foreground/90 md:text-base">
              That relationship is one-directional by design: Ethereum prices,
              Solana quotes. Bitcoin contributes flow — reading receipts on{" "}
              <Link to="/claim/tart" className="text-primary hover:underline">ATART</Link>{" "}
              route a BRC-20 bonus into the same curve.
            </p>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-2xl uppercase tracking-widest text-accent">
              <Link2 className="h-5 w-5" /> The URUU bridge
            </h2>
            <p className="text-sm leading-relaxed text-foreground/90 md:text-base">
              <Link to="/token/uruu" className="text-primary hover:underline">URUU</Link>{" "}
              is live on zkSync Era. Connecting the Ethereum SKYNT pool to
              the Solana wURUU curve is an opt-in wrap that is not live. The
              wrapped representation on Solana is the destination side of that
              route — see the{" "}
              <Link to="/tokenomics" className="text-primary hover:underline">
                cross-chain lattice map
              </Link>{" "}
              for the full topology, including the{" "}
              <Link to="/token/aetx" className="text-primary hover:underline">AETX</Link>{" "}
              round seal on Bitcoin.
            </p>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-display text-2xl uppercase tracking-widest text-gold">
              <ShieldCheck className="h-5 w-5" /> Disclosure
            </h2>
            <p className="text-sm leading-relaxed text-foreground/90 md:text-base">
              Aetherion makes no price, revenue, or return claims about SKYNT
              or any other tick documented here. These pages describe how the
              liquidity legs are wired; nothing on them is an offer, a
              solicitation, or financial advice. Verify every contract and
              pool yourself before interacting with it.
            </p>
          </section>

          <section>
            <h2 className="mb-4 font-display text-2xl uppercase tracking-widest text-primary">
              Frequently asked
            </h2>
            <div className="space-y-3">
              {FAQS.map((f) => (
                <Card key={f.q} className="bg-card/60 backdrop-blur-sm">
                  <CardContent className="p-4">
                    <h3 className="mb-1 text-sm font-medium">{f.q}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </article>

        <section className="mt-12 border-t border-border pt-8">
          <h2 className="mb-4 text-sm uppercase tracking-widest text-muted-foreground">
            Explore further
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {[
              { label: "URUU on zkSync", href: "/token/uruu" },
              { label: "wURUU on Solana", href: "/token/wuruu" },
              { label: "Custom bonding curve", href: "/token/lattice" },
              { label: "AETX token page", href: "/token/aetx" },
              { label: "Full tokenomics", href: "/tokenomics" },
              { label: "Verified contracts", href: "/contracts" },
            ].map((l) => (
              <li key={l.href}>
                <Link
                  to={l.href}
                  className="flex items-center justify-between rounded-md border border-border px-4 py-3 text-sm transition-colors hover:bg-muted"
                >
                  <span>{l.label}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-12 text-center">
          <Button asChild size="lg" className="gap-2">
            <Link to="/tokenomics">
              Read the full tokenomics
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
