// /tarot/meanings/:slug — individual tarot card page. Targets
// long-tail keywords like "The Fool meaning", "Three of Cups reversed".
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles, ArrowRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getTarotCard, TAROT_CARDS } from "@/data/tarotCards";
import NotFound from "./NotFound";

const SITE = "https://aetherion-oracle.com";

const TarotCardMeaning = () => {
  const { slug = "" } = useParams();
  const card = getTarotCard(slug);
  if (!card) return <NotFound />;

  const idx = TAROT_CARDS.findIndex((c) => c.slug === slug);
  const prev = TAROT_CARDS[(idx - 1 + TAROT_CARDS.length) % TAROT_CARDS.length];
  const next = TAROT_CARDS[(idx + 1) % TAROT_CARDS.length];

  const title = `${card.name} — Tarot Meaning (Upright & Reversed) | Aetherion`;
  const desc = `${card.name} tarot card meaning online: ${card.upright.slice(0, 110)}…`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${card.name} — Tarot Card Meaning`,
    description: desc,
    mainEntityOfPage: `${SITE}/tarot/meanings/${card.slug}`,
    about: card.name,
    keywords: [card.name, "tarot", "tarot meaning", ...card.keywords].join(", "),
  };

  return (
    <div className="min-h-screen text-foreground relative">
      <GalacticBackground />
      <PageHead title={title} description={desc} path={`/tarot/meanings/${card.slug}`} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-10 md:py-16">
        <Link to="/tarot/meanings" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="w-4 h-4" /> All tarot meanings
        </Link>

        <header className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Badge variant="outline" className="uppercase tracking-widest text-[10px]">
              {card.arcana === "major" ? "Major Arcana" : `Minor · ${card.suit}`}
            </Badge>
            {card.number !== undefined && (
              <span className="font-mono text-xs text-muted-foreground">
                #{String(card.number)}
              </span>
            )}
          </div>
          <h1 className="font-display text-4xl md:text-5xl gradient-neon-text tracking-widest uppercase">
            {card.name}
          </h1>
          <p className="text-xs font-mono text-muted-foreground mt-3 tracking-wider">
            {card.keywords.join(" · ")}
          </p>
        </header>

        <section className="space-y-6">
          <Card className="bg-card/60 backdrop-blur-sm">
            <CardContent className="p-5">
              <h2 className="font-display text-sm uppercase tracking-widest text-gold mb-2">Upright</h2>
              <p className="text-sm leading-relaxed text-foreground/90">{card.upright}</p>
            </CardContent>
          </Card>

          <Card className="bg-card/60 backdrop-blur-sm">
            <CardContent className="p-5">
              <h2 className="font-display text-sm uppercase tracking-widest text-gold mb-2">Reversed</h2>
              <p className="text-sm leading-relaxed text-foreground/90">{card.reversed}</p>
            </CardContent>
          </Card>

          <Card className="border-primary/40 bg-primary/5 backdrop-blur-sm">
            <CardContent className="p-5">
              <h2 className="font-display text-sm uppercase tracking-widest text-primary mb-2">
                Caduceus Reading
              </h2>
              <p className="text-sm leading-relaxed">{card.caduceus}</p>
            </CardContent>
          </Card>
        </section>

        <div className="my-10 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <Button asChild size="lg">
            <Link to={`/tarot?card=${card.slug}`}>
              <Sparkles className="w-4 h-4 mr-2" /> Draw a spread with {card.name}
            </Link>
          </Button>
          <div className="text-xs font-mono text-muted-foreground">
            Free tarot online · No signup required
          </div>
        </div>

        <nav className="grid grid-cols-2 gap-3 pt-6 border-t border-border">
          <Link to={`/tarot/meanings/${prev.slug}`} className="group">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Previous</div>
            <div className="font-display text-sm group-hover:text-primary transition-colors flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> {prev.name}
            </div>
          </Link>
          <Link to={`/tarot/meanings/${next.slug}`} className="group text-right">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Next</div>
            <div className="font-display text-sm group-hover:text-primary transition-colors flex items-center justify-end gap-1">
              {next.name} <ArrowRight className="w-3 h-3" />
            </div>
          </Link>
        </nav>
      </div>
    </div>
  );
};

export default TarotCardMeaning;
