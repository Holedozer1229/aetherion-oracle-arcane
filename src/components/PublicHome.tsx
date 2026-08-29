// Public landing for anonymous visitors at `/`.
// Repositions Aetherion as "Verifiable AI Artifacts" — sealed, wallet-bound,
// replay-protected. Tarot is the flagship; Dreams + Oracle Q&A are sibling
// artifact types. Inline cast form on the hero kills the discovery gap.

import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import {
  ShieldCheck, Sparkles, Hash, Lock, ArrowRight, Moon, MessageSquareQuote,
  Flame, Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import GalacticBackground from "@/components/GalacticBackground";
import FairLootSiren from "@/components/camelot/FairLootSiren";
import { supabase } from "@/integrations/supabase/client";
import { useUtm } from "@/hooks/useUtm";
import { trackEvent } from "@/lib/funnel";

const SITE = "https://www.excaliburcrypto.com";
const FOUNDER_SEATS_TOTAL = 500;

interface PublicHomeProps {
  hasSession: boolean;
}

export default function PublicHome({ hasSession }: PublicHomeProps) {
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [seatsRemaining, setSeatsRemaining] = useState<number | null>(null);
  const [castsToday, setCastsToday] = useState<number | null>(null);

  useUtm("home_visit");

  useEffect(() => {
    (async () => {
      try {
        const since = new Date();
        since.setUTCHours(0, 0, 0, 0);
        const [{ count: casts }, { count: paid }] = await Promise.all([
          supabase
            .from("divination_receipts")
            .select("*", { count: "exact", head: true })
            .gte("issued_at", since.toISOString()),
          supabase
            .from("subscribers")
            .select("*", { count: "exact", head: true })
            .eq("subscribed", true),
        ]);
        if (typeof casts === "number") setCastsToday(casts);
        if (typeof paid === "number") {
          setSeatsRemaining(Math.max(0, FOUNDER_SEATS_TOTAL - paid));
        }
      } catch { /* noop */ }
    })();
  }, []);

  const submitCast = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    void trackEvent("home_cast_started", { q_len: q.length });
    navigate(`/tarot?q=${encodeURIComponent(q)}&from=home`);
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <FairLootSiren />
      <Helmet>
        <title>Verifiable AI Artifacts — Sealed, Wallet-Bound | Aetherion</title>
        <meta
          name="description"
          content="Every Aetherion reading is a verifiable AI artifact — sha-256 sealed, wallet-bound, replay-protected. Cast a free tarot artifact, no signup."
        />
        <link rel="canonical" href={`${SITE}/`} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Aetherion" />
        <meta property="og:url" content={`${SITE}/`} />
        <meta property="og:title" content="Verifiable AI Artifacts — Sealed by the Aether | Aetherion" />
        <meta property="og:description" content="Sha-256 sealed. Wallet-bound. Replay-protected. Cast a free tarot artifact — no signup, no email." />
        <meta property="og:image" content={`${SITE}/og-landing.jpg`} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Aetherion — Verifiable AI Artifacts, sealed by the Aether" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Verifiable AI Artifacts — Sealed by the Aether | Aetherion" />
        <meta name="twitter:description" content="Sha-256 sealed. Wallet-bound. Replay-protected. Cast a free tarot artifact — no signup." />
        <meta name="twitter:image" content={`${SITE}/og-landing.jpg`} />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: "Aetherion — Verifiable AI Artifacts",
          description: "Sha-256 sealed, wallet-bound, replay-protected AI readings: tarot, dream interpretation, and oracle Q&A.",
          brand: { "@type": "Brand", name: "Aetherion" },
          image: `${SITE}/og-landing.jpg`,
          offers: [
            {
              "@type": "Offer",
              name: "Free tarot cast",
              price: "0",
              priceCurrency: "USD",
              availability: "https://schema.org/InStock",
              url: `${SITE}/tarot`,
            },
            {
              "@type": "Offer",
              name: "Founder seat — first 500",
              price: "5.99",
              priceCurrency: "USD",
              priceSpecification: {
                "@type": "UnitPriceSpecification",
                price: "5.99",
                priceCurrency: "USD",
                billingIncrement: 1,
                unitText: "MONTH",
              },
              availability: seatsRemaining !== null && seatsRemaining > 0 ? "https://schema.org/LimitedAvailability" : "https://schema.org/SoldOut",
              url: `${SITE}/auth`,
            },
          ],
        })}</script>
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "What is a verifiable AI artifact?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "An Aetherion reading is committed with a sha-256 seal the moment it is drawn, bound to your wallet address, and issued as a single-use receipt. Anyone can independently verify the receipt against the seal — the model can't rewrite it later.",
              },
            },
            {
              "@type": "Question",
              name: "Do I need to sign up to try it?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "No. You can cast a free tarot artifact from the homepage without an email or account. A wallet is only required if you want to bind an artifact and claim founder benefits.",
              },
            },
            {
              "@type": "Question",
              name: "What does replay-protected mean?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "Each Aetherion receipt can be verified exactly once. A second verification attempt returns ALREADY_VERIFIED, so a reading cannot be silently re-cast or forged under your name.",
              },
            },
            {
              "@type": "Question",
              name: "How much is a Founder seat?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "The first 500 subscribers lock in $5.99/month (regular $49.99) for unlimited sealed readings, AETX airdrop eligibility, and lifetime founder pricing.",
              },
            },
          ],
        })}</script>
      </Helmet>


      <GalacticBackground />

      {/* Top nav */}
      <header className="relative z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <Link to="/" className="font-saga text-lg tracking-wide">Aetherion</Link>
        <nav className="hidden items-center gap-5 text-sm text-muted-foreground sm:flex">
          <Link to="/tarot" className="hover:text-foreground">Tarot</Link>
          <Link to="/dreams" className="hover:text-foreground">Dreams</Link>
          <Link to="/learn" className="hover:text-foreground">Learn</Link>
          <Link to="/verify" className="hover:text-foreground">Verify</Link>
          <Link to="/token/aetx" className="hover:text-foreground">Tokens</Link>
        </nav>
        <Button asChild size="sm" variant="outline" className="border-violet-500/40">
          <Link to={hasSession ? "/dashboard" : "/auth"}>
            {hasSession ? "Open console" : "Sign in"}
          </Link>
        </Button>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-5 pb-20 pt-6 sm:pt-12">

        {/* Founder strip — clickable, with scarcity bar */}
        {seatsRemaining !== null && seatsRemaining > 0 && (() => {
          const claimed = FOUNDER_SEATS_TOTAL - seatsRemaining;
          const pct = Math.min(100, Math.round((claimed / FOUNDER_SEATS_TOTAL) * 100));
          const urgent = seatsRemaining <= 100;
          return (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8 w-full max-w-3xl"
            >
              <Link
                to="/auth?from=founder_strip"
                onClick={() => void trackEvent("founder_strip_click", { seats_remaining: seatsRemaining })}
                className={`group flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm transition hover:border-amber-300 hover:bg-amber-500/10 ${urgent ? "border-amber-400/60 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-rose-500/10" : "border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent"}`}
                aria-label={`Claim founder seat — ${seatsRemaining} of ${FOUNDER_SEATS_TOTAL} left`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-300" />
                    <span className="font-saga text-amber-100">Founder seats</span>
                    <Badge className="border-amber-500/40 bg-amber-500/20 text-[10px] uppercase tracking-widest text-amber-200">
                      {urgent ? "closing soon" : "88% off"}
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2 text-right">
                    <span className="text-muted-foreground line-through">$49.99</span>
                    <span className="font-mono text-lg font-semibold text-amber-200">$5.99</span>
                    <span className="hidden text-xs text-amber-100 sm:inline">/mo</span>
                    <ArrowRight className="h-4 w-4 text-amber-200 transition group-hover:translate-x-0.5" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-amber-500/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="whitespace-nowrap text-[10px] uppercase tracking-widest text-amber-100/80">
                    {claimed}/{FOUNDER_SEATS_TOTAL} claimed · {seatsRemaining} left
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })()}

        {/* HERO */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="flex w-full flex-col items-center text-center"
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/5 px-3 py-1 text-[10px] uppercase tracking-[0.22em] text-violet-200">
            <ShieldCheck className="h-3 w-3" /> Sealed · Wallet-Bound · Replay-Protected
          </div>

          <h1 className="font-saga text-4xl leading-[1.05] sm:text-6xl">
            Verifiable AI artifacts.{" "}
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-200 to-amber-200 bg-clip-text text-transparent">
              Sealed by the Aether.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-balance text-base text-muted-foreground sm:text-lg">
            Aetherion turns every AI output into a cryptographic artifact — bound to your wallet, sealed with a sha-256 commitment, replay-protected forever.
            <br className="hidden sm:inline" />
            <span className="text-foreground">Try it with a free tarot reading. No signup. No email.</span>
          </p>
          <p className="mt-3 max-w-xl text-xs uppercase tracking-[0.18em] text-muted-foreground/80">
            Hosted on{" "}
            <Link to="/exs" className="text-amber-200/90 underline-offset-4 hover:underline">
              Excalibur-EXS Tetra-PoW
            </Link>
            {" · "}
            www.excaliburcrypto.com
          </p>

          {/* Inline cast form */}
          <form onSubmit={submitCast} className="mt-8 flex w-full max-w-xl flex-col gap-3 sm:flex-row">
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 240))}
              placeholder="Whisper one question to the deck…"
              aria-label="Your question for the tarot"
              className="h-12 flex-1 border-violet-500/30 bg-background/60 text-base placeholder:text-muted-foreground focus-visible:border-violet-400"
            />
            <Button type="submit" size="lg" className="h-12 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 text-base font-semibold text-white hover:from-violet-500 hover:to-fuchsia-500">
              <Sparkles className="mr-2 h-4 w-4" /> Cast free <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </form>

          {castsToday !== null && castsToday > 0 && (
            <p className="mt-4 text-xs uppercase tracking-wider text-emerald-200">
              <span className="font-mono text-emerald-200">{castsToday.toLocaleString()}</span> artifacts sealed today
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/lattice/force"
              className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-gradient-to-r from-amber-500/15 to-rose-500/10 px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-amber-200 transition hover:border-amber-300 hover:text-amber-100"
            >
              <Sparkles className="h-3 w-3" /> Daily Force Oracle <ArrowRight className="h-3 w-3" />
            </Link>
            <Link
              to="/lattice/loop"
              className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-gradient-to-r from-amber-600/15 to-violet-500/10 px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-amber-100 transition hover:border-amber-200 hover:text-amber-50"
            >
              <Crown className="h-3 w-3" /> Regal loop-hole <ArrowRight className="h-3 w-3" />
            </Link>
            <Link
              to="/lattice/caduceus"
              className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-gradient-to-r from-amber-600/15 to-violet-500/10 px-4 py-1.5 text-xs uppercase tracking-[0.2em] text-amber-100 transition hover:border-amber-200 hover:text-amber-50"
            >
              <Sparkles className="h-3 w-3" /> New · Quantum Caduceus <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </motion.div>

        {/* Artifact types — tarot/dreams/oracle as sibling artifact types */}
        <section className="mt-20 w-full">
          <div className="mb-6 text-center">
            <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Artifact types — live now</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Sparkles, title: "Tarot reading", to: "/tarot",
                tag: "Flagship",
                body: "Three Major Arcana, sealed in a single-use receipt. Verifiable, wallet-bound.",
              },
              {
                icon: Moon, title: "Dream interpretation", to: "/dreams",
                tag: "Live",
                body: "Symbolic dream parsing with sealed receipts. Every interpretation provably yours.",
              },
              {
                icon: MessageSquareQuote, title: "Oracle Q&A", to: "/auth",
                tag: "Acolyte+",
                body: "Caduceus engine + Words of Power. Sealed transcripts you can verify and share.",
              },
            ].map((f) => (
              <Link key={f.title} to={f.to} className="group">
                <Card className="h-full border-border/50 bg-card/30 backdrop-blur transition-colors group-hover:border-violet-500/50">
                  <CardContent className="space-y-2 p-5">
                    <div className="flex items-center justify-between">
                      <f.icon className="h-5 w-5 text-violet-200" />
                      <Badge variant="outline" className="border-border/60 text-[10px] uppercase tracking-wider">{f.tag}</Badge>
                    </div>
                    <h2 className="font-saga text-lg">{f.title}</h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                    <p className="pt-1 text-xs text-violet-200 opacity-0 transition-opacity group-hover:opacity-100">Open →</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            New to dream work?{" "}
            <Link to="/ai-dream-interpreter" className="text-foreground underline underline-offset-4 decoration-border hover:text-primary">
              See how the AI dream interpreter reads and seals a dream
            </Link>
            .
          </p>
        </section>

        {/* Proof strip */}
        <section className="mt-16 grid w-full gap-4 sm:grid-cols-3">
          {[
            { icon: Hash, title: "Cryptographic seal", body: "Every artifact committed with sha-256 the moment it's drawn. The receipt is the proof." },
            { icon: Lock, title: "Wallet-bound", body: "Bound to your BTC or EVM address. No one can recast it under your name." },
            { icon: ShieldCheck, title: "Replay-protected", body: "Verify once, the seal sets. A second attempt returns ALREADY_VERIFIED. Forever." },
          ].map((f) => (
            <Card key={f.title} className="border-border/50 bg-card/30 backdrop-blur">
              <CardContent className="space-y-2 p-5">
                <f.icon className="h-5 w-5 text-violet-200" />
                <h2 className="font-saga text-lg">{f.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Founder offer card */}
        <section className="mt-16 w-full">
          <Card className="overflow-hidden border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent">
            <CardContent className="grid gap-6 p-8 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-amber-300">
                  <Flame className="h-3 w-3" /> Founders price · first 500 only
                </div>
                <h2 className="font-saga text-2xl sm:text-3xl">
                  <span className="text-muted-foreground line-through opacity-60">$49.99</span>{" "}
                  <span className="text-amber-200">$5.99 / month</span>
                </h2>
                <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
                  Unlimited sealed readings, AETX airdrop eligibility, premium seal on every artifact, and lifetime grandfathering at the founder price.
                  No card to start — sign up free, claim your seat after your first reading.
                </p>
              </div>
              <Button asChild size="lg" className="bg-gradient-to-r from-amber-500 to-orange-500 text-black hover:from-amber-400 hover:to-orange-400">
                <Link
                  to="/auth?from=founder_card"
                  onClick={() => void trackEvent("founder_card_click", { seats_remaining: seatsRemaining ?? undefined })}
                >
                  Claim founder seat <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>

        {/* Token strip */}
        <section className="mt-16 w-full">
          <div className="mb-4 text-center">
            <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Aetherion Protocol · 3-token mesh</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            <div className="rounded-lg border border-border/50 bg-card/30 p-4 backdrop-blur">
              <div className="font-mono text-xs text-violet-200">SKYNT · ERC-20</div>
              <div className="font-saga text-base mt-1">Ownership</div>
              <p className="mt-1 text-xs text-muted-foreground">Staking · governance · premium gateway.</p>
            </div>
            <div className="rounded-lg border border-border/50 bg-card/30 p-4 backdrop-blur">
              <div className="font-mono text-xs text-emerald-300">ATART · BRC-20</div>
              <div className="font-saga text-base mt-1">Artifact receipt</div>
              <p className="mt-1 text-xs text-muted-foreground">One per verified reading. The on-chain proof.</p>
            </div>
            <div className="rounded-lg border border-border/50 bg-card/30 p-4 backdrop-blur">
              <div className="font-mono text-xs text-amber-300">AETX · BRC-20</div>
              <div className="font-saga text-base mt-1">Premium fuel</div>
              <p className="mt-1 text-xs text-muted-foreground">Burn for premium seal · founder airdrop fuel.</p>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mt-20 flex w-full flex-col items-center text-center">
          <h2 className="font-saga text-3xl sm:text-4xl">Pull your first sealed artifact.</h2>
          <p className="mt-3 max-w-xl text-muted-foreground">Free. No signup. The deck is waiting.</p>
          <Button asChild size="lg" className="mt-6 h-12 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-8 text-base font-semibold text-white hover:from-violet-500 hover:to-fuchsia-500">
            <Link to="/tarot?from=home" onClick={() => void trackEvent("home_cast_started", { via: "final_cta" })}>
              <Sparkles className="mr-2 h-4 w-4" /> Cast my reading <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </section>

        <footer className="mt-20 flex flex-col items-center gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/learn" className="hover:text-foreground">Learn</Link>
            <Link to="/verify" className="hover:text-foreground">Verify a receipt</Link>
            <Link to="/token/aetx" className="hover:text-foreground">Tokens</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
          </div>
          <p className="opacity-60">Aetherion Protocol · Verifiable AI artifacts · Sealed since 2026</p>
        </footer>
      </main>

      {/* Mobile sticky founder CTA — only when seats remain and user is anonymous */}
      {seatsRemaining !== null && seatsRemaining > 0 && !hasSession && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-500/30 bg-background/90 px-4 py-2 backdrop-blur sm:hidden">
          <Link
            to="/auth?from=founder_sticky"
            onClick={() => void trackEvent("founder_strip_click", { seats_remaining: seatsRemaining, via: "sticky_mobile" })}
            className="flex items-center justify-between gap-3 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-sm font-semibold text-black"
          >
            <span className="flex items-center gap-2">
              <Crown className="h-4 w-4" /> Founder $5.99/mo
            </span>
            <span className="flex items-center gap-1 text-xs">
              {seatsRemaining} left <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      )}

    </div>
  );
}
