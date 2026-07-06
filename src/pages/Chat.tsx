import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Mic, Square, Volume2, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import { PageHead } from "@/components/PageHead";
import { supabase } from "@/integrations/supabase/client";
import SelfContainedLlmBanner from "@/components/SelfContainedLlmBanner";
import PoeticsFooter from "@/components/PoeticsFooter";
import PaywallCTA from "@/components/PaywallCTA";
import { useVoiceRecorder, transcribeWav, streamSpeech, type SpeechHandle } from "@/lib/voice";
import { expandSlashCommand, SLASH_COMMANDS } from "@/lib/chatCommands";

type Msg = { role: "user" | "assistant"; content: string; toolNote?: string };
type Thread = { id: string; title: string; updated_at: string };

const MAX_CHARS = 4000;

export default function Chat() {
  const { threadId } = useParams<{ threadId?: string }>();
  const navigate = useNavigate();

  const [userId, setUserId] = useState<string | null | undefined>(undefined); // undefined = loading
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [provider, setProvider] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [matchedThreadIds, setMatchedThreadIds] = useState<Set<string> | null>(null);
  const [snippets, setSnippets] = useState<Record<string, string>>({});
  const [searching, setSearching] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Voice input + TTS
  const voice = useVoiceRecorder();
  const [transcribing, setTranscribing] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const speechRef = useRef<SpeechHandle | null>(null);

  // Slash-command popover
  const [showSlash, setShowSlash] = useState(false);
  const slashMatches = useMemo(() => {
    const q = input.trim().toLowerCase();
    if (!q.startsWith("/") || q.includes(" ")) return [];
    return SLASH_COMMANDS.filter((c) => c.key.startsWith(q));
  }, [input]);


  // Auth gate
  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.user?.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserId(session?.user?.id ?? null);
    });
    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  // Debounced content search across messages
  useEffect(() => {
    const q = search.trim();
    if (!userId || q.length < 2) {
      setMatchedThreadIds(null);
      setSnippets({});
      setSearching(false);
      return;
    }
    setSearching(true);
    const handle = setTimeout(async () => {
      const escaped = q.replace(/[%_\\]/g, (c) => `\\${c}`);
      const { data, error } = await supabase
        .from("chat_messages" as never)
        .select("thread_id,content,created_at")
        .ilike("content", `%${escaped}%`)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) { console.error(error); setSearching(false); return; }
      const ids = new Set<string>();
      const snips: Record<string, string> = {};
      for (const row of (data ?? []) as Array<{ thread_id: string; content: string }>) {
        if (snips[row.thread_id]) continue;
        ids.add(row.thread_id);
        const idx = row.content.toLowerCase().indexOf(q.toLowerCase());
        const start = Math.max(0, idx - 24);
        snips[row.thread_id] = (start > 0 ? "…" : "") + row.content.slice(start, start + 100);
      }
      setMatchedThreadIds(ids);
      setSnippets(snips);
      setSearching(false);
    }, 250);
    return () => clearTimeout(handle);
  }, [search, userId]);

  // Load thread list
  const refreshThreads = useCallback(async () => {
    const { data, error } = await supabase
      .from("chat_threads" as never)
      .select("id,title,updated_at")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) { console.error(error); return [] as Thread[]; }
    const list = (data ?? []) as Thread[];
    setThreads(list);
    return list;
  }, []);

  // On sign-in, load threads and route to most recent (or create one)
  useEffect(() => {
    if (!userId) return;
    (async () => {
      const list = await refreshThreads();
      if (!threadId) {
        if (list.length > 0) navigate(`/chat/${list[0].id}`, { replace: true });
        else {
          const id = await createThread();
          if (id) navigate(`/chat/${id}`, { replace: true });
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Load messages for active thread
  useEffect(() => {
    if (!userId || !threadId) { setMessages([]); return; }
    setLoadingThread(true);
    (async () => {
      const { data, error } = await supabase
        .from("chat_messages" as never)
        .select("role,content,created_at")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });
      if (error) {
        toast.error("Could not load thread", { description: error.message });
        setMessages([]);
      } else {
        setMessages(
          ((data ?? []) as Array<{ role: string; content: string }>)
            .filter((r) => r.role === "user" || r.role === "assistant")
            .map((r) => ({ role: r.role as "user" | "assistant", content: r.content })),
        );
      }
      setLoadingThread(false);
    })();
  }, [userId, threadId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    if (!streaming && !loadingThread) textareaRef.current?.focus();
  }, [streaming, loadingThread, threadId]);

  async function createThread(title = "New conversation"): Promise<string | null> {
    if (!userId) return null;
    const { data, error } = await supabase
      .from("chat_threads" as never)
      .insert({ user_id: userId, title } as never)
      .select("id,title,updated_at")
      .single();
    if (error || !data) { toast.error("Could not create thread", { description: error?.message }); return null; }
    const t = data as unknown as Thread;
    setThreads((prev) => [t, ...prev]);
    return t.id;
  }

  async function newChat() {
    const id = await createThread();
    if (id) navigate(`/chat/${id}`);
  }

  async function deleteThread(id: string) {
    if (!confirm("Delete this conversation?")) return;
    const { error } = await supabase.from("chat_threads" as never).delete().eq("id", id);
    if (error) { toast.error("Delete failed", { description: error.message }); return; }
    const remaining = threads.filter((t) => t.id !== id);
    setThreads(remaining);
    if (id === threadId) {
      if (remaining[0]) navigate(`/chat/${remaining[0].id}`, { replace: true });
      else {
        const newId = await createThread();
        if (newId) navigate(`/chat/${newId}`, { replace: true });
      }
    }
  }

  async function renameIfFirstMessage(text: string) {
    if (!threadId) return;
    const current = threads.find((t) => t.id === threadId);
    if (!current || current.title !== "New conversation") return;
    const title = text.slice(0, 60);
    await supabase.from("chat_threads" as never).update({ title } as never).eq("id", threadId);
    setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, title } : t)));
  }

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming || !userId || !threadId) return;

    // Slash-command expansion. `displayUser` is what the user sees in the
    // transcript; `llmContent` is what the LLM actually receives.
    const expanded = expandSlashCommand(text);
    const displayUser = expanded?.displayUser ?? text;
    const llmUserContent = expanded?.llmContent ?? text;
    const toolNote = expanded?.toolNote;

    // Optimistic UI (with any oracle toolNote attached to the assistant turn)
    const nextMessages: Msg[] = [
      ...messages,
      { role: "user", content: displayUser },
      { role: "assistant", content: "", toolNote },
    ];
    setMessages(nextMessages);
    setInput("");
    setShowSlash(false);
    setStreaming(true);

    // Persist user message (display copy so the transcript reads naturally)
    const { error: userInsertErr } = await supabase.from("chat_messages" as never).insert({
      thread_id: threadId, user_id: userId, role: "user", content: displayUser,
    } as never);
    if (userInsertErr) {
      toast.error("Could not save message", { description: userInsertErr.message });
      setStreaming(false);
      return;
    }
    void renameIfFirstMessage(displayUser);

    const ac = new AbortController();
    abortRef.current = ac;
    let acc = "";

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-stream`;
      const { data: sessionData } = await supabase.auth.getSession();
      const jwt = sessionData.session?.access_token;
      if (!jwt) {
        toast.error("Please sign in to chat");
        setStreaming(false);
        return;
      }
      // Build LLM payload: swap the last user turn's content for the
      // expanded slash prompt while keeping the rest of the history intact.
      const llmMessages = nextMessages.slice(0, -1).map((m, i, arr) =>
        i === arr.length - 1 && m.role === "user"
          ? { role: m.role, content: llmUserContent }
          : { role: m.role, content: m.content },
      );
      const res = await fetch(url, {
        method: "POST",
        signal: ac.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({ messages: llmMessages }),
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
            if (line.startsWith("{") && line.endsWith("}")) throw e;
          }
        }
      }
    } catch (e: unknown) {
      const err = e as { name?: string; message?: string };
      if (err?.name === "AbortError") {
        toast.message("Stream stopped");
      } else {
        toast.error("Chat failed", { description: err?.message ?? String(e) });
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;

      // Persist assistant message (whatever streamed)
      if (acc.trim()) {
        const { error: asstErr } = await supabase.from("chat_messages" as never).insert({
          thread_id: threadId, user_id: userId, role: "assistant", content: acc,
        } as never);
        if (asstErr) console.error("assistant persist failed", asstErr);
      } else {
        // Remove empty placeholder
        setMessages((m) => {
          const last = m[m.length - 1];
          if (last?.role === "assistant" && last.content === "") return m.slice(0, -1);
          return m;
        });
      }
      void refreshThreads();
    }
  }, [input, messages, streaming, userId, threadId, threads, refreshThreads]);

  function stop() { abortRef.current?.abort(); }

  // Voice → transcript → send. Records via useVoiceRecorder, then hits
  // /voice-transcribe and drops the final text into the input for review.
  const toggleVoice = useCallback(async () => {
    if (voice.status === "recording") {
      const blob = await voice.stop();
      if (!blob) { toast.message("Recording too short — try again."); return; }
      setTranscribing(true);
      try {
        const text = await transcribeWav(blob);
        if (!text) { toast.message("Didn't catch that — try again."); return; }
        setInput((prev) => (prev ? `${prev} ${text}` : text));
      } catch (e) {
        toast.error("Transcription failed", { description: (e as Error).message });
      } finally {
        setTranscribing(false);
      }
      return;
    }
    try {
      await voice.start();
    } catch {
      toast.error("Microphone permission denied");
    }
  }, [voice]);

  // Speak an assistant reply through streaming TTS. Toggling on the same
  // message stops playback; starting a new one cancels the previous stream.
  const speakMessage = useCallback(async (idx: number, text: string) => {
    if (speakingIdx === idx) {
      speechRef.current?.stop();
      speechRef.current = null;
      setSpeakingIdx(null);
      return;
    }
    speechRef.current?.stop();
    setSpeakingIdx(idx);
    try {
      const handle = await streamSpeech(text.slice(0, 3500));
      speechRef.current = handle;
      handle.done.finally(() => {
        if (speechRef.current === handle) {
          speechRef.current = null;
          setSpeakingIdx((cur) => (cur === idx ? null : cur));
        }
      });
    } catch (e) {
      setSpeakingIdx(null);
      toast.error("Voice playback failed", { description: (e as Error).message });
    }
  }, [speakingIdx]);

  useEffect(() => () => { speechRef.current?.stop(); }, []);


  // — Render —
  if (userId === undefined) {
    return <main className="min-h-screen grid place-items-center bg-background text-muted-foreground text-sm">loading…</main>;
  }
  if (userId === null) {
    return (
      <main className="min-h-screen grid place-items-center bg-background text-foreground p-6 text-center">
        <PageHead title="Aetherion · Live Chat" description="Sign in to chat with the Aetherion oracle." path="/chat" />
        <div className="space-y-3">
          <h1 className="text-2xl font-display tracking-widest text-primary">AETHERION · LIVE</h1>
          <p className="text-sm text-muted-foreground">Sign in to save and resume conversations across sessions.</p>
          <Link to="/auth?next=/chat" className="inline-block underline text-primary">sign in →</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <PageHead
        title="Aetherion · Live Chat"
        description="Stream conversations with the Aetherion oracle. Threads saved per user account."
        path="/chat"
      />
      <div className="max-w-6xl mx-auto h-screen flex">
        {/* Sidebar */}
        <aside className="hidden md:flex w-64 border-r flex-col">
          <div className="p-3 border-b flex items-center justify-between">
            <span className="text-xs font-mono tracking-widest text-muted-foreground">THREADS</span>
            <Button size="sm" variant="ghost" onClick={newChat}>+ new</Button>
          </div>
          <div className="p-2 border-b">
            <div className="relative">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="search titles & messages…"
                className="w-full bg-background border border-border rounded px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs px-1"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
            {search.trim().length >= 2 && (
              <p className="text-[10px] text-muted-foreground mt-1 px-1 font-mono">
                {searching ? "searching…" : `${(() => {
                  const q = search.trim().toLowerCase();
                  return threads.filter((t) =>
                    t.title.toLowerCase().includes(q) || matchedThreadIds?.has(t.id)
                  ).length;
                })()} match`}
              </p>
            )}
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {(() => {
              const q = search.trim().toLowerCase();
              const filtered = q.length >= 2
                ? threads.filter((t) => t.title.toLowerCase().includes(q) || matchedThreadIds?.has(t.id))
                : threads;
              if (threads.length === 0) {
                return <p className="text-xs text-muted-foreground px-3 py-4">No conversations yet.</p>;
              }
              if (filtered.length === 0) {
                return <p className="text-xs text-muted-foreground px-3 py-4">No matches.</p>;
              }
              return filtered.map((t) => (
                <div
                  key={t.id}
                  className={`group flex items-start gap-1 px-2 ${t.id === threadId ? "bg-primary/10" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/chat/${t.id}`)}
                    className="flex-1 text-left py-2 px-1 hover:text-primary min-w-0"
                    title={t.title}
                  >
                    <div className="truncate text-xs">{t.title || "Untitled"}</div>
                    {q.length >= 2 && snippets[t.id] && !t.title.toLowerCase().includes(q) && (
                      <div className="truncate text-[10px] text-muted-foreground font-mono mt-0.5">
                        {snippets[t.id]}
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteThread(t.id)}
                    className="opacity-0 group-hover:opacity-60 hover:opacity-100 text-xs px-1 py-2"
                    aria-label="Delete thread"
                  >
                    ✕
                  </button>
                </div>
              ));
            })()}
          </div>
        </aside>


        {/* Conversation */}
        <section className="flex-1 flex flex-col px-4 py-4">
          <div className="mb-3"><SelfContainedLlmBanner compact /></div>
          <header className="flex items-center justify-between border-b pb-3">
            <div>
              <h1 className="text-xl font-display tracking-widest text-primary">AETHERION · LIVE</h1>
              <p className="text-[11px] text-muted-foreground font-mono">
                {provider && model ? `${provider} · ${model}` : "saved to your account"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" className="md:hidden" onClick={newChat}>+ new</Button>
              <Link to="/" className="text-xs text-muted-foreground hover:text-foreground underline">home</Link>
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 overflow-y-auto py-4 space-y-4">
            {loadingThread && <p className="text-xs text-muted-foreground">loading thread…</p>}
            {!loadingThread && messages.length === 0 && (
              <div className="text-center text-muted-foreground text-sm pt-20 space-y-2">
                <p className="font-display tracking-widest text-primary">ask the lattice</p>
                <p className="text-xs">
                  Routed through your active LLM provider. Switch any time in{" "}
                  <Link to="/admin/settings" className="underline">/admin/settings</Link>.
                </p>
              </div>
            )}
            {messages.map((m, i) => {
              const assistantCount = messages.slice(0, i + 1).filter((x) => x.role === "assistant" && x.content).length;
              const showUpsell = m.role === "assistant" && m.content && assistantCount > 0 && assistantCount % 4 === 0
                && !(streaming && i === messages.length - 1);
              return (
                <div key={i}>
                  <div
                    className={
                      m.role === "user"
                        ? "ml-auto max-w-[85%] bg-primary/10 border border-primary/30 rounded-lg px-3 py-2 text-sm whitespace-pre-wrap"
                        : "mr-auto max-w-[90%] bg-card/60 border border-border rounded-lg px-3 py-2 text-sm whitespace-pre-wrap font-serif leading-relaxed"
                    }
                  >
                    {m.content || <span className="text-muted-foreground animate-pulse">…channeling</span>}
                    {m.role === "assistant" && m.content && !(streaming && i === messages.length - 1) && (
                      <PoeticsFooter text={m.content} />
                    )}
                  </div>
                  {showUpsell && (
                    <div className="my-4">
                      <PaywallCTA
                        variant="card"
                        source="chat_inline"
                        tier="oracle_pro"
                        headline="Enjoying the oracle? Go deeper."
                        subline="You've cast a few readings — Oracle Pro lifts the daily cap, unlocks Pro Vision dreams, and seals every reading on-chain."
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t pt-3 space-y-2">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, MAX_CHARS))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); }
              }}
              placeholder="whisper to the oracle… (enter to send, shift+enter for newline)"
              rows={2}
              className="resize-none"
              disabled={streaming || loadingThread}
            />
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground font-mono">
                {input.length}/{MAX_CHARS} · saved to your account
              </span>
              <div className="flex gap-2">
                {streaming ? (
                  <Button type="button" variant="secondary" size="sm" onClick={stop}>stop</Button>
                ) : (
                  <Button type="submit" size="sm" disabled={!input.trim() || !threadId}>send</Button>
                )}
              </div>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
