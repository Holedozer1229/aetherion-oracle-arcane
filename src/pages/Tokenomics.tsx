// /tokenomics — canonical explainer for the Aetherion token stack (ATART,
// AETX, EXCALIBUR). Static, SEO-tuned, no wallet required. Links deep into
// mining, claim, contracts, and the oracle landing pages to raise crawl depth.
import { Link } from "react-router-dom";
import { ArrowRight, Coins, ShieldCheck, Layers, Flame, ChevronRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import AetxDeployStatus from "@/components/AetxDeployStatus";
import UruuContractCard from "@/components/UruuContractCard";
import CrossChainMap from "@/components/CrossChainMap";

const SITE = "https://aetherion-oracle.com";

const TOKENS = [
  {
    tick: "ATART",
    name: "Aetherion Tarot Token",
    chain: "Bitcoin L1 · BRC-20",
    supply: "21,000,000",
    mint: "+1 ATART per verified tarot reading",
    role: "Practice receipt — accumulates as you cast, claim when you're ready.",
    color: "text-gold",
    href: "/claim/tart",
  },
  {
    tick: "AETX",
    name: "Aetherion Excalibur",
    chain: "Bitcoin L1 · BRC-20",
    supply: "1,000,000",
    mint: "Round-based mining attestation",
    role: "Governance & coordination — the on-chain seal of an EXCALIBUR round.",
    color: "text-primary",
    href: "/token/aetx",
  },
  {
    tick: "EXCALIBUR",
    name: "Mining Receipt",
    chain: "Arbitrum One",
    supply: "Uncapped, round-emitted",
    mint: "Emitted per divinatory event (reading, dream, petition)",
    role: "Non-financial proof-of-practice. Free-tier friendly, subsidized gas.",
    color: "text-accent",
    href: "/mining",
  },
  {
    tick: "URUU",
    name: "Lattice bridge asset",
    chain: "zkSync Era · ERC-20",
    supply: "On-chain · see explorer",
    mint: "Immutable contract — no wrap mint here",
    role: "Live token. Custom bonding curve and wrap are calculators only.",
    color: "text-primary",
    href: "/token/uruu",
  },
];

const FAQS = [
  {
    q: "Is ATART a security or an investment?",
    a: "No. ATART is a practice receipt: one token per verified tarot reading. It exists to make your divinatory history countable and portable, not to be traded as a financial instrument. Aetherion makes no revenue, price, or return claims.",
  },
  {
    q: "How is AETX different from ATART?",
    a: "ATART is minted by any user through readings; AETX is minted by EXCALIBUR mining rounds and functions as the coordination token. Both are BRC-20 on Bitcoin mainnet, both are freely inspectable via any BRC-20 indexer.",
  },
  {
    q: "Do I pay gas to mint?",
    a: "You pay Bitcoin network fees when you inscribe (BRC-20 inscriptions always cost sats). Aetherion subsidizes EXCALIBUR mining on Arbitrum for free-tier and Pro accounts, so day-to-day divinatory use is gas-free.",
  },
  {
    q: "Where can I verify supply and inscriptions?",
    a: "Every BRC-20 op is public on Bitcoin. Use ordinals.com, unisat.io, or any indexer to look up the AETX and ATART ticks. The reveal transactions are linked from /token/aetx and /claim/tart.",
  },
  {
    q: "Can the supply change?",
    a: "The BRC-20 deploy op fixes max supply at inscription time — 21M for ATART, 1M for AETX. Neither cap can be raised without a new tick, which would be a distinct token.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: "Aetherion Tokenomics — ATART, AETX, EXCALIBUR",
  description:
    "Full tokenomics for Aetherion's divinatory token stack: ATART (tarot receipts), AETX (Excalibur coordination), EXCALIBUR (mining attestations). Supply, mint mechanics, chain, and role.",
  mainEntityOfPage: `${SITE}/tokenomics`,
  author: { "@type": "Organization", name: "Aetherion Oracle" },
};

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const Tokenomics = () => {
  return (
    <div className="min-h-screen text-foreground relative">
      <GalacticBackground />
      <PageHead
        title="Aetherion Tokenomics — ATART, AETX & EXCALIBUR Explained"
        description="Full tokenomics for Aetherion's on-chain divination stack: ATART tarot receipts, AETX Excalibur BRC-20, EXCALIBUR mining. Supply, mint mechanics, chains."
        path="/tokenomics"
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-20">
        <nav className="text-xs text-muted-foreground mb-6 flex items-center gap-1.5">
          <Link to="/" className="hover:text-foreground">Aetherion</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Tokenomics</span>
        </nav>

        <header className="mb-10">
          <Badge variant="outline" className="mb-4 uppercase tracking-widest text-[10px]">
            Tokenomics
          </Badge>
          <h1 className="font-display text-4xl md:text-5xl gradient-neon-text tracking-widest uppercase mb-4">
            Aetherion Tokenomics
          </h1>
          <p className="text-lg text-muted-foreground">
            Three tokens, one loop: <strong>ATART</strong> is the practice
            receipt for every tarot reading, <strong>AETX</strong> is the
            Excalibur coordination token, and <strong>EXCALIBUR</strong> is
            the free mining attestation emitted whenever divinatory signal
            crosses the lattice.
          </p>
        </header>

        <div className="mb-8 space-y-4">
          <AetxDeployStatus />
          <UruuContractCard compact />
        </div>

        <section className="mb-12 grid gap-4 sm:grid-cols-2">
          {TOKENS.map((t) => (
            <Card key={t.tick} className="bg-card/60 backdrop-blur-sm">
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <Coins className={`h-4 w-4 ${t.color}`} />
                  <span className={`font-mono text-lg ${t.color}`}>{t.tick}</span>
                </div>
                <div className="text-xs font-mono text-muted-foreground">{t.chain}</div>
                <h2 className="font-display text-sm uppercase tracking-widest">{t.name}</h2>
                <dl className="text-sm space-y-1">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Supply</dt>
                    <dd className="font-mono">{t.supply}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs mt-2">Mint</dt>
                    <dd className="text-xs">{t.mint}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs mt-2">Role</dt>
                    <dd className="text-xs">{t.role}</dd>
                  </div>
                </dl>
                <Button asChild variant="ghost" size="sm" className="mt-2 w-full justify-between">
                  <Link to={t.href}>
                    Details <ArrowRight className="h-3 w-3" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </section>

        <article className="space-y-10">
          <CrossChainMap />

          <section>
            <h2 className="font-display text-2xl uppercase tracking-widest text-gold mb-3 flex items-center gap-2">
              <Layers className="h-5 w-5" /> The three-token loop
            </h2>
            <p className="text-sm md:text-base text-foreground/90 leading-relaxed mb-3">
              Aetherion's tokens are not a fundraising instrument — they are
              the accounting layer of a divinatory practice. Every reading
              you cast on the{" "}
              <Link to="/tarot" className="text-primary hover:underline">tarot engine</Link>{" "}
              emits <strong>+1 ATART</strong> to your off-chain balance. When
              you're ready, the{" "}
              <Link to="/claim/tart" className="text-primary hover:underline">claim page</Link>{" "}
              inscribes those ATART as a real BRC-20 op on Bitcoin, sent to
              a wallet you control.
            </p>
            <p className="text-sm md:text-base text-foreground/90 leading-relaxed">
              In parallel, every meaningful event on the{" "}
              <Link to="/oracle/crypto-divination" className="text-primary hover:underline">
                crypto divination
              </Link>{" "}
              stack emits an EXCALIBUR attestation on Arbitrum. When enough
              attestations accumulate to close a round, an{" "}
              <Link to="/token/aetx" className="text-primary hover:underline">AETX</Link>{" "}
              inscription is minted as the round seal. That's the loop:
              readings → ATART; mining rounds → AETX; the whole system → EXCALIBUR.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Distribution & fair-launch
            </h2>
            <p className="text-sm md:text-base text-foreground/90 leading-relaxed mb-3">
              There is no team allocation, no pre-mine, no investor round.
              ATART is minted purely by user action (one per verified tarot
              reading). AETX is minted only by closing a mining round — the
              team has no separate allocation and no privileged mint path.
            </p>
            <ul className="text-sm space-y-2 list-disc pl-5 text-foreground/90">
              <li><strong>Zero pre-mine</strong> on ATART. Every token in circulation was minted by an actual reading.</li>
              <li><strong>Zero team allocation</strong> on AETX. Round rewards are earned, not granted.</li>
              <li><strong>Zero VC.</strong> Aetherion is self-funded; the tokens carry no revenue-share promise.</li>
              <li><strong>All inscriptions are public</strong> and auditable via any BRC-20 indexer.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl uppercase tracking-widest text-accent mb-3 flex items-center gap-2">
              <Flame className="h-5 w-5" /> Utility, not speculation
            </h2>
            <p className="text-sm md:text-base text-foreground/90 leading-relaxed mb-3">
              These tokens are receipts. Their value is that they make a
              usually-ephemeral practice — tarot, dreamwork, oracle inquiry
              — auditable across time. A three-year-old ATART receipt
              proves you cast a reading three years ago; an AETX round-seal
              proves an EXCALIBUR round closed on a specific block.
            </p>
            <p className="text-sm md:text-base text-foreground/90 leading-relaxed">
              For the archetypal frame behind each receipt, read{" "}
              <Link to="/tarot/meanings/the-magician" className="text-primary hover:underline">The Magician</Link>{" "}
              (manifestation and sealed intent),{" "}
              <Link to="/tarot/meanings/the-world" className="text-primary hover:underline">The World</Link>{" "}
              (completed cycles), and{" "}
              <Link to="/tarot/meanings/wheel-of-fortune" className="text-primary hover:underline">Wheel of Fortune</Link>{" "}
              (rounds turning). The tokens are how those archetypes leave a
              fingerprint on-chain.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl uppercase tracking-widest text-gold mb-4">
              Frequently asked
            </h2>
            <div className="space-y-3">
              {FAQS.map((f) => (
                <Card key={f.q} className="bg-card/60 backdrop-blur-sm">
                  <CardContent className="p-4">
                    <h3 className="font-medium text-sm mb-1">{f.q}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.a}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </article>

        <section className="mt-12 border-t border-border pt-8">
          <h2 className="text-sm uppercase tracking-widest text-muted-foreground mb-4">
            Explore further
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {[
              { label: "Claim ATART on Bitcoin", href: "/claim/tart" },
              { label: "AETX token page", href: "/token/aetx" },
              { label: "URUU on zkSync", href: "/token/uruu" },
              { label: "SKYNT on Ethereum", href: "/token/skynt" },
              { label: "wURUU on Solana", href: "/token/wuruu" },
              { label: "It from Bit (Wheeler)", href: "/lattice/bit" },
              { label: "Custom bonding curve", href: "/token/lattice" },
              { label: "EXCALIBUR mining", href: "/mining" },
              { label: "Verified contracts", href: "/contracts" },
              { label: "BRC-20 Oracle explainer", href: "/oracle/brc20-oracle" },
              { label: "Crypto Divination explainer", href: "/oracle/crypto-divination" },
              { label: "Comprehensive tarot guide", href: "/tarot/guide" },
              { label: "Cast a free tarot reading", href: "/tarot" },
            ].map((l) => (
              <li key={l.href}>
                <Link
                  to={l.href}
                  className="flex items-center justify-between rounded-md border border-border px-4 py-3 text-sm hover:bg-muted transition-colors"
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
            <Link to="/tarot">
              Cast a reading — mint your first ATART
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default Tokenomics;
