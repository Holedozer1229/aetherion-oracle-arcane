import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { toPng } from "html-to-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Download, Share2, Sparkles, Shuffle, Feather, Loader2, Palette, Wand2 } from "lucide-react";
import { detectWallets, connect, inscribeText, type Wallet } from "@/lib/btcWallet";

// --- Oracle data ---------------------------------------------------------
const ARCANA = [
  { name: "The Void Walker", element: "Aether", keyword: "Threshold" },
  { name: "The Comet Mother", element: "Fire", keyword: "Awakening" },
  { name: "The Mirror of Hours", element: "Water", keyword: "Reflection" },
  { name: "The Silent Loom", element: "Earth", keyword: "Patience" },
  { name: "The Hollow Crown", element: "Aether", keyword: "Surrender" },
  { name: "The Glass Serpent", element: "Air", keyword: "Cunning" },
  { name: "The Burning Garden", element: "Fire", keyword: "Devotion" },
  { name: "The Tidewatcher", element: "Water", keyword: "Listening" },
  { name: "The Bone Cartographer", element: "Earth", keyword: "Memory" },
  { name: "The Lantern Bearer", element: "Aether", keyword: "Guidance" },
  { name: "The Untold Hour", element: "Air", keyword: "Becoming" },
  { name: "The Salt Oracle", element: "Water", keyword: "Truth" },
  { name: "The Iron Moth", element: "Fire", keyword: "Persistence" },
  { name: "The Quiet Architect", element: "Earth", keyword: "Foundation" },
  { name: "The Astral Twin", element: "Aether", keyword: "Mirror-self" },
  { name: "The Verdant Wound", element: "Earth", keyword: "Healing" },
  { name: "The Final Page", element: "Air", keyword: "Closure" },
  { name: "The First Spark", element: "Fire", keyword: "Origin" },
  { name: "The Drowned Star", element: "Water", keyword: "Release" },
  { name: "The Hidden Door", element: "Aether", keyword: "Invitation" },
  { name: "The Wolf at Dawn", element: "Earth", keyword: "Instinct" },
  { name: "The Empty Chalice", element: "Water", keyword: "Renewal" },
];

const WHISPERS = [
  "The thread you almost cut is the one that holds.",
  "What you call hesitation is the universe drawing breath.",
  "Speak the name you've been avoiding. It already knows you.",
  "The door you fear is painted on a wall you can step through.",
  "Your patience is being counted in a currency you'll soon spend.",
  "Two paths converge inside you. Choose the one that frightens the architect.",
  "A small kindness today rewrites a chapter you haven't read yet.",
  "The silence is not empty. It is full of arriving things.",
  "What you released last moon is composting into next month's bloom.",
  "Trust the version of you that hasn't happened yet.",
  "The omen is in the ordinary. Look again at the cup.",
  "You are not late. You are precisely on the spiral.",
  "An old story is asking permission to end.",
  "The stranger in your dream was a forgotten part of you waving hello.",
  "Stop translating. Some signals only land in the body.",
  "Your no is a holy syllable. Use it.",
  "Tend the small fire. The great fire is watching.",
  "A name you'll soon meet is already being whispered toward you.",
  "The river does not negotiate with the stone. It outlasts it.",
  "What blooms in you tonight was planted by a self you no longer remember.",
  "The compass needle trembles because it knows.",
  "You are the question and the season of its answer.",
];

// --- deterministic RNG ---------------------------------------------------
function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function genSeed(): string {
  const a = "aeiouy";
  const c = "bcdfghjklmnprstvwxz";
  let s = "";
  for (let i = 0; i < 6; i++) s += (i % 2 ? a : c)[Math.floor(Math.random() * (i % 2 ? a.length : c.length))];
  return s + "-" + Math.floor(Math.random() * 9000 + 1000);
}

interface OracleCard {
  seed: string;
  number: string;
  arcanum: typeof ARCANA[number];
  whisper: string;
  reversed: boolean;
  hue: number;
}

function deriveCard(seed: string): OracleCard {
  const rnd = mulberry32(hashString("atart::" + seed));
  const arcanum = ARCANA[Math.floor(rnd() * ARCANA.length)];
  const whisper = WHISPERS[Math.floor(rnd() * WHISPERS.length)];
  const reversed = rnd() < 0.22;
  const hue = Math.floor(rnd() * 360);
  const num = Math.floor(rnd() * 10000).toString().padStart(4, "0");
  return { seed, arcanum, whisper, reversed, hue, number: num };
}

// --- Card UI -------------------------------------------------------------
function CardArtwork({ card }: { card: OracleCard }) {
  const { arcanum, whisper, reversed, hue, number, seed } = card;
  const h1 = hue;
  const h2 = (hue + 60) % 360;
  const h3 = (hue + 200) % 360;
  return (
    <div
      className="relative w-[540px] h-[810px] overflow-hidden rounded-[28px] shadow-2xl"
      style={{
        background: `
          radial-gradient(circle at 25% 15%, hsl(${h1} 75% 55% / 0.55), transparent 55%),
          radial-gradient(circle at 80% 80%, hsl(${h2} 70% 50% / 0.45), transparent 60%),
          radial-gradient(circle at 50% 50%, hsl(${h3} 80% 30% / 0.6), transparent 70%),
          linear-gradient(180deg, #0a0a18 0%, #14102a 50%, #08060f 100%)
        `,
      }}
    >
      {/* starfield */}
      <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 540 810">
        {Array.from({ length: 90 }).map((_, i) => {
          const r = mulberry32(hashString(seed + ":" + i));
          const x = r() * 540;
          const y = r() * 810;
          const s = r() * 1.6 + 0.2;
          const o = r() * 0.8 + 0.2;
          return <circle key={i} cx={x} cy={y} r={s} fill="white" opacity={o} />;
        })}
      </svg>

      {/* frame */}
      <div className="absolute inset-4 rounded-[22px] border border-white/20" />
      <div className="absolute inset-6 rounded-[18px] border border-white/10" />

      {/* header */}
      <div className="absolute top-8 left-0 right-0 flex items-center justify-between px-10 text-white/70 text-[11px] tracking-[0.3em] uppercase">
        <span>ATART · Oracle</span>
        <span>№ {number}</span>
      </div>

      {/* central sigil */}
      <div className="absolute top-[140px] left-1/2 -translate-x-1/2" style={{ transform: `translateX(-50%) ${reversed ? "rotate(180deg)" : ""}` }}>
        <svg width="260" height="260" viewBox="0 0 260 260">
          <defs>
            <radialGradient id={`g-${seed}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={`hsl(${h1} 100% 75%)`} stopOpacity="0.9" />
              <stop offset="100%" stopColor={`hsl(${h3} 80% 30%)`} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="130" cy="130" r="120" fill={`url(#g-${seed})`} />
          <circle cx="130" cy="130" r="90" fill="none" stroke="white" strokeOpacity="0.5" strokeWidth="1" />
          <circle cx="130" cy="130" r="60" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const x1 = 130 + Math.cos(a) * 60;
            const y1 = 130 + Math.sin(a) * 60;
            const x2 = 130 + Math.cos(a) * 120;
            const y2 = 130 + Math.sin(a) * 120;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="white" strokeOpacity="0.25" strokeWidth="0.8" />;
          })}
          {/* unique glyph polygon */}
          {(() => {
            const r = mulberry32(hashString(seed + ":glyph"));
            const pts: string[] = [];
            const sides = 5 + Math.floor(r() * 4);
            for (let i = 0; i < sides; i++) {
              const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
              const rad = 35 + r() * 20;
              pts.push(`${130 + Math.cos(a) * rad},${130 + Math.sin(a) * rad}`);
            }
            return <polygon points={pts.join(" ")} fill="none" stroke={`hsl(${h1} 100% 80%)`} strokeWidth="1.5" strokeOpacity="0.9" />;
          })()}
          <circle cx="130" cy="130" r="4" fill="white" />
        </svg>
      </div>

      {/* title */}
      <div className="absolute top-[420px] left-0 right-0 px-10 text-center">
        <div className="text-white/50 text-[10px] tracking-[0.35em] uppercase mb-2">
          {arcanum.element} · {reversed ? "Reversed" : "Upright"}
        </div>
        <h2 className="text-white text-[34px] font-serif leading-tight" style={{ fontFamily: "Cormorant Garamond, Georgia, serif" }}>
          {arcanum.name}
        </h2>
        <div className="text-white/60 text-sm italic mt-1">— {arcanum.keyword} —</div>
      </div>

      {/* whisper */}
      <div className="absolute bottom-[110px] left-0 right-0 px-12 text-center">
        <p className="text-white/85 text-[17px] leading-snug" style={{ fontFamily: "Cormorant Garamond, Georgia, serif" }}>
          “{whisper}”
        </p>
      </div>

      {/* footer */}
      <div className="absolute bottom-6 left-0 right-0 flex items-center justify-between px-10 text-white/55 text-[10px] tracking-[0.25em] uppercase">
        <span>aetherion-oracle.com</span>
        <span>seed · {seed}</span>
      </div>
    </div>
  );
}

// --- Page ----------------------------------------------------------------
export default function OracleCard() {
  const [params, setParams] = useSearchParams();
  const { toast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const seed = params.get("seed") ?? "";
  useEffect(() => {
    if (!seed) {
      const next = genSeed();
      setParams({ seed: next }, { replace: true });
    }
  }, [seed, setParams]);

  const card = useMemo(() => (seed ? deriveCard(seed) : null), [seed]);

  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/oracle-card?seed=${seed}` : "";

  async function exportPng() {
    if (!cardRef.current) return;
    setBusy("export");
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `atart-oracle-${seed}.png`;
      a.click();
      toast({ title: "Card exported", description: "Saved to your downloads." });
    } catch (e) {
      toast({ title: "Export failed", description: String((e as Error).message), variant: "destructive" });
    } finally {
      setBusy(null);
    }
  }

  async function copyShare() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "ATART Oracle", text: card ? `${card.arcanum.name} — ${card.whisper}` : "Draw your card", url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast({ title: "Link copied", description: shareUrl });
      }
    } catch { /* user cancelled */ }
  }

  function reshuffle() {
    setParams({ seed: genSeed() }, { replace: false });
  }

  async function inscribe() {
    if (!card) return;
    const wallets = detectWallets();
    if (!wallets.length) {
      toast({ title: "No BTC wallet detected", description: "Install Unisat or Xverse to inscribe.", variant: "destructive" });
      return;
    }
    setBusy("inscribe");
    try {
      const w: Wallet = wallets[0];
      await connect(w);
      const payload = JSON.stringify({
        p: "atart-oracle",
        op: "card",
        tick: "ATART",
        seed,
        n: card.number,
        arcanum: card.arcanum.name,
        element: card.arcanum.element,
        keyword: card.arcanum.keyword,
        reversed: card.reversed,
        whisper: card.whisper,
        url: shareUrl,
        ts: new Date().toISOString(),
      });
      const res = await inscribeText(w, payload);
      toast({
        title: "Ordinal inscribed",
        description: res.inscriptionId ? `id ${res.inscriptionId.slice(0, 14)}…` : `tx ${res.revealTx.slice(0, 14)}…`,
      });
    } catch (e) {
      toast({ title: "Inscription failed", description: String((e as Error).message), variant: "destructive" });
    } finally {
      setBusy(null);
    }
  }

  if (!card) return null;

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <Badge variant="outline" className="mb-3">
            <Sparkles className="w-3 h-3 mr-1" /> ATART Oracle
          </Badge>
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Your Card Has Been Drawn</h1>
          <p className="text-sm text-muted-foreground">
            Each seed yields one card — forever the same. Share, export, or inscribe it on Bitcoin.
          </p>
        </div>

        <div className="flex justify-center mb-6">
          <div ref={cardRef}>
            <CardArtwork card={card} />
          </div>
        </div>

        <Card className="p-4 flex flex-wrap gap-2 justify-center">
          <Button onClick={exportPng} disabled={!!busy} variant="default">
            {busy === "export" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Export PNG
          </Button>
          <Button onClick={copyShare} variant="secondary">
            <Share2 className="w-4 h-4 mr-2" /> Share link
          </Button>
          <Button onClick={reshuffle} variant="outline">
            <Shuffle className="w-4 h-4 mr-2" /> Draw another
          </Button>
          <Button onClick={inscribe} disabled={!!busy} variant="outline">
            {busy === "inscribe" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Feather className="w-4 h-4 mr-2" />}
            Inscribe as Ordinal
          </Button>
        </Card>

        <div className="text-center mt-6 text-xs text-muted-foreground">
          <p>Permalink: <code className="text-foreground/80">{shareUrl}</code></p>
          <p className="mt-2">
            Need ATART? <Link to="/claim/tart" className="underline">Claim your tokens →</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
