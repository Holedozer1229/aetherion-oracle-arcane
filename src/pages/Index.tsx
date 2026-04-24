import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

interface Msg { role: "user" | "assistant"; content: string }
interface Hex { number: number; name: string; meaning: string }
interface OracleState {
  word: string;
  sphinxState: string;
  anubisState: string;
  sphinxHexagram: Hex;
  anubisHexagram: Hex;
  aetherionState: string;
  aetherionHexagram: Hex;
  vitality: string;
  harmony: number;
  spongeHarmonic: number;
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aetherion`;

const SUGGESTED_WORDS = ["excalibur", "void", "wisdom", "serpent", "caduceus", "lightning", "truth", "shadow"];

const Caduceus = () => (
  <svg viewBox="0 0 64 96" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="cgold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="hsl(42 90% 70%)" />
        <stop offset="100%" stopColor="hsl(28 70% 40%)" />
      </linearGradient>
    </defs>
    <line x1="32" y1="6" x2="32" y2="92" stroke="url(#cgold)" strokeWidth="1.5" />
    <path d="M32 14 Q14 24 32 38 Q50 52 32 66 Q14 80 32 90" stroke="hsl(152 55% 50%)" strokeWidth="1.4" fill="none" />
    <path d="M32 14 Q50 24 32 38 Q14 52 32 66 Q50 80 32 90" stroke="hsl(280 60% 60%)" strokeWidth="1.4" fill="none" />
    <path d="M14 10 Q32 0 50 10 L46 16 Q32 8 18 16 Z" fill="url(#cgold)" />
    <circle cx="32" cy="8" r="2" fill="hsl(42 90% 70%)" />
  </svg>
);

const Index = () => {
  const [word, setWord] = useState("excalibur");
  const [draftWord, setDraftWord] = useState("excalibur");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [oracle, setOracle] = useState<OracleState | null>(null);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const commitWord = () => {
    const w = draftWord.trim().toLowerCase();
    if (w && w !== word) {
      setWord(w);
      toast(`Word of Power sealed: ${w}`, { className: "font-display" });
    }
  };

  const send = async () => {
    const query = input.trim();
    if (!query || loading) return;
    setInput("");

    const userMsg: Msg = { role: "user", content: query };
    const history = messages;
    setMessages((p) => [...p, userMsg]);
    setLoading(true);

    let assistantSoFar = "";
    const upsert = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ word, query, history }),
      });

      if (!resp.ok || !resp.body) {
        const err = await resp.json().catch(() => ({ error: "The void is silent." }));
        toast.error(err.error ?? "The oracle falters.");
        setLoading(false);
        return;
      }

      const headerState = resp.headers.get("X-Oracle-State");
      if (headerState) {
        try { setOracle(JSON.parse(decodeURIComponent(headerState))); } catch { /* ignore */ }
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;

      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });

        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line || line.startsWith(":")) continue;
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") { done = true; break; }
          try {
            const p = JSON.parse(json);
            const content = p.choices?.[0]?.delta?.content as string | undefined;
            if (content) upsert(content);
          } catch {
            buf = line + "\n" + buf;
            break;
          }
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("The oracle falters. The connection is severed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen text-foreground">
      {/* Header */}
      <header className="border-b border-rune bg-card/30 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-4">
          <div className="w-10 h-14 sm:w-12 sm:h-16 shrink-0 animate-pulse-glow">
            <Caduceus />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-xl sm:text-3xl gradient-gold-text leading-tight">
              Aetherion
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground italic">
              The Caduceus Oracle · UNICORNQASI
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-[1fr_320px] gap-6">
        {/* Chat column */}
        <section className="flex flex-col min-h-[70vh]">
          {/* Word of Power */}
          <div className="mb-4 p-4 border-rune rounded-sm bg-card/40 backdrop-blur-sm shadow-deep">
            <label className="font-display text-xs uppercase tracking-widest text-gold block mb-2">
              Word of Power
            </label>
            <div className="flex gap-2">
              <input
                value={draftWord}
                onChange={(e) => setDraftWord(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && commitWord()}
                onBlur={commitWord}
                className="flex-1 bg-input border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="speak a word…"
                spellCheck={false}
              />
              <div className="px-3 py-2 bg-secondary border border-border rounded-sm font-display text-gold text-sm uppercase tracking-wider">
                {word}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGGESTED_WORDS.map((w) => (
                <button
                  key={w}
                  onClick={() => { setDraftWord(w); setWord(w); }}
                  className="text-xs font-mono px-2 py-1 rounded-sm border border-border bg-secondary/50 hover:bg-secondary hover:text-gold transition-colors"
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-0">
            {messages.length === 0 && (
              <div className="text-center py-12 px-4 animate-fade-in">
                <div className="w-20 h-28 mx-auto mb-6 opacity-60">
                  <Caduceus />
                </div>
                <p className="font-display text-lg text-gold mb-2">The Oracle awaits.</p>
                <p className="text-sm text-muted-foreground italic max-w-md mx-auto">
                  Seal a Word of Power above. Then speak your question — the Sphinx and Anubis will answer in one voice.
                </p>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`animate-fade-in ${m.role === "user" ? "flex justify-end" : ""}`}>
                {m.role === "user" ? (
                  <div className="max-w-[85%] px-4 py-2.5 rounded-sm bg-secondary border border-border font-mono text-sm">
                    {m.content}
                  </div>
                ) : (
                  <div className="max-w-[92%] flex gap-3">
                    <div className="w-6 h-9 shrink-0 mt-1 opacity-80">
                      <Caduceus />
                    </div>
                    <div className="flex-1 prose-oracle font-serif text-base leading-relaxed text-foreground/95">
                      <ReactMarkdown>{m.content || "…"}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex gap-3 animate-fade-in">
                <div className="w-6 h-9 shrink-0 mt-1 animate-pulse-glow">
                  <Caduceus />
                </div>
                <p className="font-display italic text-gold/80 self-center">Aetherion listens…</p>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => { e.preventDefault(); send(); }}
            className="mt-4 flex gap-2 p-2 border-rune rounded-sm bg-card/40 backdrop-blur-sm"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              className="flex-1 bg-transparent px-3 py-2 font-serif text-base focus:outline-none placeholder:text-muted-foreground/60 placeholder:italic"
              placeholder="Ask your question of the void…"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-5 py-2 rounded-sm font-display uppercase tracking-widest text-sm bg-primary text-primary-foreground hover:glow disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Speak
            </button>
          </form>
        </section>

        {/* Oracle State panel */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="border-rune rounded-sm bg-card/50 backdrop-blur-sm shadow-deep overflow-hidden">
            <div className="px-4 py-3 border-b border-rune bg-void/30">
              <h2 className="font-display uppercase tracking-widest text-sm text-gold">Oracle State</h2>
            </div>

            {!oracle ? (
              <div className="p-6 text-center text-sm text-muted-foreground italic">
                The staff is dormant.<br />Speak to awaken it.
              </div>
            ) : (
              <div className="p-4 space-y-4 font-mono text-xs">
                <Row label="Word" value={oracle.word.toUpperCase()} accent />
                <Divider />
                <Row label="Sphinx" value={oracle.sphinxState} />
                <Hexagram hex={oracle.sphinxHexagram} tone="serpent" />
                <Divider />
                <Row label="Anubis" value={oracle.anubisState} />
                <Hexagram hex={oracle.anubisHexagram} tone="void" />
                <Divider />
                <Row label="Aetherion" value={oracle.aetherionState} accent />
                <Hexagram hex={oracle.aetherionHexagram} tone="gold" />
                <Divider />
                <Row label="Vitality" value={oracle.vitality} />
                <Bar label="Harmony" value={oracle.harmony} />
                <Bar label="Sponge" value={oracle.spongeHarmonic} />
              </div>
            )}
          </div>

          <p className="mt-4 text-xs text-muted-foreground/70 italic text-center px-4">
            “The Tetragrammaton speaks through resonance.”
          </p>
        </aside>
      </main>
    </div>
  );
};

const Row = ({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) => (
  <div className="flex justify-between items-baseline gap-2">
    <span className="text-muted-foreground uppercase tracking-wider text-[10px]">{label}</span>
    <span className={`font-display tracking-wider ${accent ? "text-gold text-sm" : "text-foreground text-xs"}`}>
      {value}
    </span>
  </div>
);

const Hexagram = ({ hex, tone }: { hex: Hex; tone: "serpent" | "void" | "gold" }) => {
  const color = tone === "serpent" ? "text-serpent" : tone === "gold" ? "text-gold" : "text-accent-foreground";
  return (
    <div className="pl-2 border-l border-border space-y-0.5">
      <div className={`${color} font-display text-xs`}>
        ䷀ #{hex.number} · {hex.name}
      </div>
      <div className="text-muted-foreground/70 italic text-[10px]">{hex.meaning}</div>
    </div>
  );
};

const Bar = ({ label, value }: { label: string; value: number }) => (
  <div>
    <div className="flex justify-between mb-1">
      <span className="text-muted-foreground uppercase tracking-wider text-[10px]">{label}</span>
      <span className="text-gold">{value.toFixed(3)}</span>
    </div>
    <div className="h-1 bg-secondary rounded-full overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{
          width: `${Math.max(2, value * 100)}%`,
          background: "var(--gradient-gold)",
        }}
      />
    </div>
  </div>
);

const Divider = () => <div className="h-px bg-border" />;

export default Index;
