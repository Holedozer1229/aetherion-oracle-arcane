// /tarot — cinematic tarot reading powered by the Caduceus engine.
// Supports ?symbol=<slug> deep-links from /dreams/symbols/* to preselect
// a symbol-themed question and auto-cast the spread.
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Sparkles, Loader2, RotateCw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import GalacticBackground from "@/components/GalacticBackground";
import { supabase } from "@/integrations/supabase/client";
import { getDreamSymbol } from "@/data/dreamSymbols";

const SITE = "https://aetherion-oracle.com";

// 22 Major Arcana — the spine of any cinematic reading.
const MAJOR_ARCANA = [
  "The Fool", "The Magician", "The High Priestess", "The Empress", "The Emperor",
  "The Hierophant", "The Lovers", "The Chariot", "Strength", "The Hermit",
  "Wheel of Fortune", "Justice", "The Hanged Man", "Death", "Temperance",
  "The Devil", "The Tower", "The Star", "The Moon", "The Sun",
  "Judgement", "The World",
];

const SPREAD = [
  { position: "Past", role: "What you are carrying" },
  { position: "Present", role: "What is alive right now" },
  { position: "Future", role: "What is moving toward you" },
];

interface DrawnCard { name: string; reversed: boolean; }
interface Reading { cards: DrawnCard[]; interpretation: string; harmony?: number }

function drawThree(): DrawnCard[] {
  const pool = [...MAJOR_ARCANA];
  const out: DrawnCard[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push({ name: pool[idx], reversed: Math.random() < 0.3 });
    pool.splice(idx, 1);
  }
  return out;
}

const Tarot = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const symbolSlug = searchParams.get("symbol") ?? "";
  const presetSymbol = symbolSlug ? getDreamSymbol(symbolSlug) : undefined;

  const defaultQuestion = presetSymbol
    ? `What does the ${presetSymbol.symbol.toLowerCase()} in my dream want me to know?`
    : "";

  const [question, setQuestion] = useState(defaultQuestion);
  const [phase, setPhase] = useState<"ask" | "shuffling" | "revealing" | "reading">("ask");
  const [cards, setCards] = useState<DrawnCard[]>([]);
  const [reading, setReading] = useState<Reading | null>(null);

  // Auto-cast the spread once when arrived via /tarot?symbol=<slug>
  const autoCastRef = useRef(false);
  useEffect(() => {
    if (presetSymbol && !autoCastRef.current && phase === "ask") {
      autoCastRef.current = true;
      // Tiny delay so the deck render mounts before shuffle animation
      const t = setTimeout(() => { performReading(); }, 300);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetSymbol]);

  async function performReading() {
    const q = question.trim();
    if (!q) { toast.error("Whisper a question to the deck first."); return; }

    setPhase("shuffling");
    const drawn = drawThree();
    setCards(drawn);

    // Cinematic beat: shuffle ~1.4s, then flip cards one by one.
    await new Promise((r) => setTimeout(r, 1400));
    setPhase("revealing");
    await new Promise((r) => setTimeout(r, 1800));
    setPhase("reading");

    try {
      const { data, error } = await supabase.functions.invoke("tarot-reading", {
        body: {
          question: q,
          cards: drawn.map((c, i) => ({
            position: SPREAD[i].position,
            role: SPREAD[i].role,
            name: c.name,
            reversed: c.reversed,
          })),
        },
      });
      if (error) throw error;
      setReading({
        cards: drawn,
        interpretation: (data as { interpretation: string }).interpretation,
        harmony: (data as { harmony?: number }).harmony,
      });
    } catch (e) {
      const msg = (e as Error).message ?? "The cards fell silent.";
      toast.error(msg);
      setPhase("ask");
    }
  }

  function resetReading() {
    setReading(null);
    setCards([]);
    setQuestion("");
    setPhase("ask");
    autoCastRef.current = true; // prevent auto re-cast after manual reset
    if (symbolSlug) setSearchParams({}, { replace: true });
  }

  return (
    <div className="min-h-screen text-foreground relative overflow-hidden">
      <Helmet>
        <title>Cinematic AI Tarot Reading — Caduceus Engine | Aetherion Oracle</title>
        <meta
          name="description"
          content="A cinematic three-card AI tarot reading powered by Aetherion's Caduceus engine. Ask a question, watch the deck shuffle, receive a poetic interpretation."
        />
        <link rel="canonical" href={`${SITE}/tarot`} />
        <meta property="og:title" content="Cinematic AI Tarot Reading — Aetherion Oracle" />
        <meta property="og:description" content="Three-card AI tarot reading interpreted through the Caduceus engine." />
        <meta property="og:url" content={`${SITE}/tarot`} />
        <meta property="og:type" content="website" />
      </Helmet>

      <GalacticBackground harmony={reading?.harmony ?? 0.6} />

      <div className="relative z-10 max-w-4xl mx-auto px-4 py-8 space-y-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground inline-flex items-center gap-1">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
        </nav>

        <header className="text-center space-y-3">
          <Badge variant="outline" className="border-primary/40 text-primary">Caduceus tarot</Badge>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
            Cinematic <span className="text-primary">Tarot Reading</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto">
            Three Major Arcana, drawn for the question you carry. Interpreted through Aetherion's Caduceus engine.
          </p>
          {presetSymbol && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <Badge className="bg-primary/20 text-primary border-primary/40">
                Reading for: {presetSymbol.symbol}
              </Badge>
              <Link
                to={`/dreams/symbols/${presetSymbol.slug}`}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                back to symbol
              </Link>
            </div>
          )}
        </header>

        <AnimatePresence mode="wait">
          {phase === "ask" && (
            <motion.section
              key="ask"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="max-w-xl mx-auto space-y-4"
            >
              <label htmlFor="tarot-question" className="block text-sm text-muted-foreground text-center">
                What do you want the cards to answer?
              </label>
              <Input
                id="tarot-question"
                placeholder="Should I take the leap?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") performReading(); }}
                className="bg-card/60 backdrop-blur text-center text-lg h-12"
                maxLength={240}
              />
              <Button onClick={performReading} size="lg" className="w-full">
                <Sparkles className="mr-2 h-5 w-5" /> Shuffle the deck
              </Button>
            </motion.section>
          )}

          {phase !== "ask" && (
            <motion.section
              key="table"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-3 gap-3 sm:gap-6 max-w-2xl mx-auto">
                {SPREAD.map((slot, i) => {
                  const card = cards[i];
                  const flipped = phase === "revealing" || phase === "reading";
                  return (
                    <div key={slot.position} className="text-center space-y-2">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">{slot.position}</p>
                      <motion.div
                        className="relative aspect-[2/3] w-full"
                        style={{ perspective: 1200 }}
                      >
                        <motion.div
                          className="absolute inset-0"
                          style={{ transformStyle: "preserve-3d" }}
                          initial={false}
                          animate={{ rotateY: flipped ? 180 : 0 }}
                          transition={{ duration: 0.8, delay: flipped ? i * 0.35 : 0, ease: "easeInOut" }}
                        >
                          {/* Back */}
                          <div
                            className="absolute inset-0 rounded-lg border border-primary/40 bg-gradient-to-br from-primary/30 via-card to-card flex items-center justify-center"
                            style={{ backfaceVisibility: "hidden" }}
                          >
                            <motion.div
                              animate={phase === "shuffling" ? { rotate: [0, 8, -8, 0] } : { rotate: 0 }}
                              transition={{ duration: 0.6, repeat: phase === "shuffling" ? Infinity : 0 }}
                            >
                              <Sparkles className="h-8 w-8 text-primary/70" aria-hidden />
                            </motion.div>
                          </div>
                          {/* Front */}
                          <div
                            className="absolute inset-0 rounded-lg border border-primary/60 bg-card p-3 flex flex-col items-center justify-center text-center"
                            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                          >
                            {card && (
                              <>
                                <p
                                  className="text-sm sm:text-base font-semibold leading-tight"
                                  style={{ transform: card.reversed ? "rotate(180deg)" : undefined }}
                                >
                                  {card.name}
                                </p>
                                {card.reversed && (
                                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-2">reversed</p>
                                )}
                              </>
                            )}
                          </div>
                        </motion.div>
                      </motion.div>
                      <p className="text-xs text-muted-foreground italic">{slot.role}</p>
                    </div>
                  );
                })}
              </div>

              {phase === "reading" && !reading && (
                <div className="text-center text-muted-foreground flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> The Oracle is reading the spread…
                </div>
              )}

              {reading && (
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                  <Card className="border-primary/40 bg-card/70 backdrop-blur">
                    <CardContent className="p-6 space-y-4">
                      <h2 className="text-2xl font-semibold">The Reading</h2>
                      <div className="prose prose-invert max-w-none whitespace-pre-wrap text-foreground/90 leading-relaxed">
                        {reading.interpretation}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <Button onClick={resetReading} variant="outline">
                          <RotateCw className="mr-2 h-4 w-4" /> Another question
                        </Button>
                        <Button asChild>
                          <Link to="/dreams">Bring a dream to Aetherion</Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Tarot;
