import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import { PageHead } from "@/components/PageHead";

type Msg = { role: "user" | "assistant"; content: string };

const STORAGE_KEY = "aetherion.chat.v1";
const MAX_CHARS = 4000;

function loadHistory(): Msg[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((m) =>
      m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    );
  } catch {
    return [];
  }
}

export default function Chat() {
  const [messages, setMessages] = useState<Msg[]>(() => loadHistory());
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [provider, setProvider] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Persist
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-100)));
    } catch { /* quota / private mode */ }
  }, [messages]);

  // Auto-scroll to bottom on new tokens
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  // Focus composer
  useEffect(() => {
    if (!streaming) textareaRef.current?.focus();
  }, [streaming]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;

    const next: Msg[] = [...messages, { role: "user", content: text }, { role: "assistant", content: "" }];
    setMessages(next);
    setInput("");
    setStreaming(true);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-stream`;
      const res = await fetch(url, {
        method: "POST",
        signal: ac.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: next.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      setProvider(res.headers.get("X-LLM-Provider"));
      setModel(res.headers.get("X-LLM-Model"));

      if (!res.ok || !res.body) {
        let detail = `HTTP ${res.status}`;
        try { const j = await res.json(); detail = j.error ?? detail; } catch { /* */ }
        throw new Error(detail);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          try {
            const obj = JSON.parse(line);
            if (typeof obj.delta === "string") {
              acc += obj.delta;
              setMessages((m) => {
                const copy = m.slice();
                copy[copy.length - 1] = { role: "assistant", content: acc };
                return copy;
              });
            } else if (obj.error) {
              throw new Error(obj.error);
            }
          } catch (e) {
            // surface parsing/upstream errors, keep stream loop alive otherwise
            if (line.startsWith("{") && line.endsWith("}")) throw e;
          }
        }
      }
    } catch (e: any) {
      if (e?.name === "AbortError") {
        toast.message("Stream stopped");
      } else {
        toast.error("Chat failed", { description: e?.message ?? String(e) });
        // Remove the empty assistant placeholder if nothing streamed
        setMessages((m) => {
          const last = m[m.length - 1];
          if (last?.role === "assistant" && last.content === "") return m.slice(0, -1);
          return m;
        });
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [input, messages, streaming]);

  function stop() {
    abortRef.current?.abort();
  }

  function reset() {
    if (streaming) abortRef.current?.abort();
    setMessages([]);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* */ }
    toast.success("Conversation cleared");
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHead
        title="Aetherion · Live Chat"
        description="Stream conversations with the Aetherion oracle, routed through your selected LLM provider."
        canonical="/chat" path="/chat"
      />
      <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col h-screen">
        <header className="flex items-center justify-between border-b pb-3">
          <div>
            <h1 className="text-xl font-display tracking-widest text-primary">
              AETHERION · LIVE
            </h1>
            <p className="text-[11px] text-muted-foreground font-mono">
              {provider && model
                ? `${provider} · ${model}`
                : "streaming oracle · type below"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/" className="text-xs text-muted-foreground hover:text-foreground underline">
              home
            </Link>
            <Button size="sm" variant="ghost" onClick={reset} disabled={streaming || messages.length === 0}>
              new
            </Button>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto py-4 space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground text-sm pt-20 space-y-2">
              <p className="font-display tracking-widest text-primary">ask the lattice</p>
              <p className="text-xs">
                Routed through your active LLM provider. Switch it any time in{" "}
                <Link to="/admin/settings" className="underline">/admin/settings</Link>.
              </p>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-auto max-w-[85%] bg-primary/10 border border-primary/30 rounded-lg px-3 py-2 text-sm whitespace-pre-wrap"
                  : "mr-auto max-w-[90%] bg-card/60 border border-border rounded-lg px-3 py-2 text-sm whitespace-pre-wrap font-serif leading-relaxed"
              }
            >
              {m.content || (
                <span className="text-muted-foreground animate-pulse">…channeling</span>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); send(); }}
          className="border-t pt-3 space-y-2"
        >
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, MAX_CHARS))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="whisper to the oracle… (enter to send, shift+enter for newline)"
            rows={2}
            className="resize-none"
            disabled={streaming}
          />
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground font-mono">
              {input.length}/{MAX_CHARS} · stored in this browser
            </span>
            <div className="flex gap-2">
              {streaming ? (
                <Button type="button" variant="secondary" size="sm" onClick={stop}>
                  stop
                </Button>
              ) : (
                <Button type="submit" size="sm" disabled={!input.trim()}>
                  send
                </Button>
              )}
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
