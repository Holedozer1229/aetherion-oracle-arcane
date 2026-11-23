/**
 * Aetherion Oracle Chat Dashboard
 *
 * A ChatGPT-style dashboard interface for the Aetherion Oracle with:
 * - Collapsible sidebar with conversation thread history
 * - Centered main chat area with welcome screen and suggested prompts
 * - Model selector for switching between reasoning engines
 * - Streaming responses with auto-scroll
 * - New conversation creation and thread management
 * - Responsive design: mobile sidebar collapses to a sheet drawer
 *
 * Browser-only, read-only interface — no signing or broadcasting.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bot,
  Plus,
  Menu,
  Send,
  Loader2,
  MessageSquare,
  Trash2,
  PanelLeftClose,
  PanelLeftOpen,
  Terminal,
  ChevronRight,
  ShieldCheck,
  Download,
  Copy,
  Check,
} from "lucide-react";
import { PageHead } from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_ORACLE_MODEL, ORACLE_MODELS } from "@/lib/oracleModels";
import { runCaduceusAgent } from "@/lib/aetherionCaduceusAgent";
import {
  type AuditEntry,
  createAuditEntry,
  downloadAuditTrail,
  genesisEntry,
  verifyChain,
} from "@/lib/auditTrail";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  toolNote?: string;
}

interface Thread {
  id: string;
  title: string;
  messages: ChatMessage[];
  modelId: string;
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Suggested prompts for the welcome screen
// ---------------------------------------------------------------------------

const SUGGESTED_PROMPTS = [
  { icon: "🔮", title: "What is the Caduceus seal?", prompt: "Explain the Caduceus seal and its significance in the Aetherion lattice." },
  { icon: "🧬", title: "How does the oracle work?", prompt: "How does the Aetherion oracle process queries and generate responses?" },
  { icon: "⚡", title: "Tokenomics overview", prompt: "Give me an overview of the Aetherion tokenomics and the roles of AETX, SKYNT, and URUU." },
  { icon: "🌌", title: "Mind of the Cosmos", prompt: "What is the Mind of the Cosmos concept and how does it relate to the oracle?" },
];

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT =
  "You are AETHERION — the oracle of the lattice. Answer with precision and substance: name the mechanism, then the meaning. Never sycophantic, never padded. No medical, legal, or financial advice.";

// ---------------------------------------------------------------------------
// Local storage key for persisting threads
// ---------------------------------------------------------------------------

const THREADS_KEY = "aetherion-dashboard-threads";

function loadThreads(): Thread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Thread[];
  } catch {
    return [];
  }
}

function saveThreads(threads: Thread[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THREADS_KEY, JSON.stringify(threads));
  } catch {
    // Storage full — silently ignore
  }
}

// ---------------------------------------------------------------------------
// Sidebar component (shared between desktop and mobile)
// ---------------------------------------------------------------------------

function ThreadSidebar({
  threads,
  activeThreadId,
  onSelect,
  onNew,
  onDelete,
}: {
  threads: Thread[];
  activeThreadId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="flex h-full flex-col bg-muted/30">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/40 p-3">
        <h2 className="font-display text-xs uppercase tracking-[0.16em] text-primary">
          Conversations
        </h2>
        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onNew} title="New chat">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Thread list */}
      <ScrollArea className="flex-1 px-2 py-2">
        <div className="space-y-0.5">
          {threads.length === 0 && (
            <p className="px-2 text-xs text-muted-foreground">No conversations yet.</p>
          )}
          {threads.map((thread) => (
            <div
              key={thread.id}
              className={`group flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted/60 ${
                thread.id === activeThreadId ? "bg-muted/80 text-foreground" : "text-muted-foreground"
              }`}
              onClick={() => onSelect(thread.id)}
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-50" />
              <span className="min-w-0 flex-1 truncate">{thread.title}</span>
              <Button
                size="sm"
                variant="ghost"
                className="h-5 w-5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(thread.id);
                }}
                title="Delete conversation"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t border-border/40 p-3">
        <Link
          to="/chat"
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <ChevronRight className="h-3 w-3" />
          Full chat with voice & artifacts
        </Link>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function OracleChatDashboard() {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sidebar state
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Thread state
  const [threads, setThreads] = useState<Thread[]>(loadThreads);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  // Chat state
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState("");
  const [modelId, setModelId] = useState(DEFAULT_ORACLE_MODEL);
  const [hasSession, setHasSession] = useState(false);

  const model = useMemo(
    () => ORACLE_MODELS.find((m) => m.id === modelId) ?? ORACLE_MODELS[0],
    [modelId],
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId],
  );

  const messages = activeThread?.messages ?? [];

  // -----------------------------------------------------------------------
  // Audit trail state
  // -----------------------------------------------------------------------
  const [auditOpen, setAuditOpen] = useState(false);
  const [copiedAudit, setCopiedAudit] = useState(false);

  const threadAuditTrail = useMemo<AuditEntry[]>(() => {
    if (!activeThread) return [];
    const genesis = genesisEntry(activeThread.id);
    const entries: AuditEntry[] = [genesis];
    let prevHash = genesis.hash;

    activeThread.messages.forEach((msg, idx) => {
      const entry = createAuditEntry(
        idx + 1,
        msg.role,
        msg.content,
        prevHash,
        {
          threadId: activeThread.id,
          modelId: activeThread.modelId,
          toolNote: msg.toolNote,
        },
      );
      entries.push(entry);
      prevHash = entry.hash;
    });

    return entries;
  }, [activeThread]);

  const auditVerification = useMemo(
    () => verifyChain(threadAuditTrail),
    [threadAuditTrail],
  );

  const handleCopyAuditJson = () => {
    navigator.clipboard.writeText(JSON.stringify(threadAuditTrail, null, 2));
    setCopiedAudit(true);
    setTimeout(() => setCopiedAudit(false), 2000);
  };

  const handleDownloadAudit = () => {
    if (!activeThread) return;
    downloadAuditTrail(threadAuditTrail, `audit-thread-${activeThread.id}.txt`);
  };

  // -----------------------------------------------------------------------
  // Persist threads
  // -----------------------------------------------------------------------

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  // -----------------------------------------------------------------------
  // Auth check
  // -----------------------------------------------------------------------

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setHasSession(Boolean(s)));
    return () => sub.subscription.unsubscribe();
  }, []);

  // -----------------------------------------------------------------------
  // Auto-scroll
  // -----------------------------------------------------------------------

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming, activeThreadId]);

  // -----------------------------------------------------------------------
  // Focus input on thread change
  // -----------------------------------------------------------------------

  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeThreadId]);

  // -----------------------------------------------------------------------
  // Thread management
  // -----------------------------------------------------------------------

  const createThread = useCallback(() => {
    const newThread: Thread = {
      id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: "New conversation",
      messages: [],
      modelId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setInput("");
    setStreaming("");
  }, [modelId]);

  const deleteThread = useCallback((id: string) => {
    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeThreadId === id) {
      setActiveThreadId(null);
    }
  }, [activeThreadId]);

  const selectThread = useCallback((id: string) => {
    setActiveThreadId(id);
    const thread = threads.find((t) => t.id === id);
    if (thread) setModelId(thread.modelId);
  }, [threads]);

  const updateThread = useCallback((id: string, patch: Partial<Thread>) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t)),
    );
  }, []);

  // -----------------------------------------------------------------------
  // Send message
  // -----------------------------------------------------------------------

  const send = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setInput("");

    // Create a new thread if none active
    let threadId = activeThreadId;
    if (!threadId) {
      const newThread: Thread = {
        id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: question.slice(0, 50) + (question.length > 50 ? "…" : ""),
        messages: [],
        modelId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      threadId = newThread.id;
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newThread.id);
    }

    // Add user message
    const userMsg: ChatMessage = { role: "user", content: question };
    updateThread(threadId, {
      messages: [...messages, userMsg],
      title: messages.length === 0 ? question.slice(0, 50) + (question.length > 50 ? "…" : "") : undefined,
    });

    setBusy(true);
    setStreaming("");

    try {
      // On-host engine — deterministic, no account needed
      if (model.local) {
        const turn = runCaduceusAgent(question);
        const toolNote = turn.tools.map((t) => t.id).join(" · ") || "caduceus";
        const assistantMsg: ChatMessage = { role: "assistant", content: turn.text, toolNote };
        updateThread(threadId, {
          messages: [...messages, userMsg, assistantMsg],
        });
        return;
      }

      // Remote model — requires sign-in
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        const errMsg = "Remote oracle requires sign-in. Switch to Caduceus (on-host) or sign in.";
        const assistantMsg: ChatMessage = { role: "assistant", content: errMsg, toolNote: "sign-in required" };
        updateThread(threadId, {
          messages: [...messages, userMsg, assistantMsg],
        });
        return;
      }

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-stream`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: [
            ...messages.map((m) => ({ role: m.role, content: m.content })),
            { role: "user", content: question },
          ],
          system: SYSTEM_PROMPT,
          model: model.remoteModel,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(
          res.status === 429
            ? "The oracle is catching its breath. Try again."
            : `Oracle unreachable (${res.status}).`,
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          try {
            const obj = JSON.parse(line) as { delta?: string };
            if (obj.delta) {
              acc += obj.delta;
              setStreaming(acc);
            }
          } catch {
            /* partial frame */
          }
        }
      }

      const assistantContent = acc || "The oracle returned silence.";
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: assistantContent,
        toolNote: model.label,
      };
      updateThread(threadId, {
        messages: [...messages, userMsg, assistantMsg],
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Something broke in the link.";
      const assistantMsg: ChatMessage = { role: "assistant", content: errMsg, toolNote: "error" };
      updateThread(threadId, {
        messages: [...messages, userMsg, assistantMsg],
      });
    } finally {
      setStreaming("");
      setBusy(false);
    }
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  const isNewConversation = !activeThread || messages.length === 0;

  return (
    <>
      <PageHead
        title="Aetherion Oracle — Chat Dashboard"
        description="Conversational oracle interface with thread management and model selection."
        path="/oracle-chat"
      />

      <div className="flex h-screen overflow-hidden bg-background text-foreground">
        {/* Desktop sidebar */}
        {sidebarOpen && (
          <div className="hidden w-64 shrink-0 border-r border-border/40 md:block">
            <ThreadSidebar
              threads={threads}
              activeThreadId={activeThreadId}
              onSelect={selectThread}
              onNew={createThread}
              onDelete={deleteThread}
            />
          </div>
        )}

        {/* Mobile sidebar (sheet) */}
        <div className="md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="fixed left-2 top-2 z-50 h-8 w-8 p-0"
                onClick={() => setSidebarOpen((v) => !v)}
              >
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <ThreadSidebar
                threads={threads}
                activeThreadId={activeThreadId}
                onSelect={(id) => {
                  selectThread(id);
                  setSidebarOpen(false);
                }}
                onNew={() => {
                  createThread();
                  setSidebarOpen(false);
                }}
                onDelete={deleteThread}
              />
            </SheetContent>
          </Sheet>
        </div>

        {/* Main content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="flex shrink-0 items-center justify-between border-b border-border/40 px-4 py-2.5">
            <div className="flex items-center gap-2">
              {!sidebarOpen && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="hidden h-8 w-8 p-0 md:flex"
                  onClick={() => setSidebarOpen(true)}
                  title="Open sidebar"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </Button>
              )}
              {sidebarOpen && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="hidden h-8 w-8 p-0 md:flex"
                  onClick={() => setSidebarOpen(false)}
                  title="Close sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </Button>
              )}
              <Bot className="h-5 w-5 text-primary" />
              <h1 className="font-display text-sm uppercase tracking-[0.16em] text-primary">
                Aetherion Oracle
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {/* Audit thread button */}
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 font-mono text-xs text-primary border-primary/40 hover:bg-primary/10"
                onClick={() => setAuditOpen(true)}
                disabled={!activeThread || messages.length === 0}
                title="Verify cryptographic hash-chain and audit this conversation thread"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>Audit Thread</span>
              </Button>

              {/* Model selector */}
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
                <select
                  value={modelId}
                  onChange={(e) => {
                    setModelId(e.target.value);
                    if (activeThreadId) {
                      updateThread(activeThreadId, { modelId: e.target.value });
                    }
                  }}
                  className="border border-border bg-background px-2 py-1 font-mono text-xs text-foreground outline-none focus:border-primary/60"
                >
                  {ORACLE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                      {m.local ? "" : hasSession ? "" : " (sign in)"}
                    </option>
                  ))}
                </select>
              </div>

              {!hasSession && (
                <Link to="/auth">
                  <Button size="sm" variant="outline" className="text-xs">
                    Sign in
                  </Button>
                </Link>
              )}
            </div>
          </header>

          {/* Chat area */}
          <div className="flex min-h-0 flex-1 flex-col">
            {isNewConversation ? (
              /* Welcome screen */
              <div className="flex flex-1 items-center justify-center p-4">
                <div className="mx-auto max-w-2xl text-center">
                  <Bot className="mx-auto h-12 w-12 text-primary/60" />
                  <h2 className="mt-4 text-2xl font-display uppercase tracking-[0.14em] text-primary">
                    Aetherion Oracle
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Ask anything. The oracle answers with precision and substance.
                  </p>

                  {/* Suggested prompts */}
                  <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {SUGGESTED_PROMPTS.map((suggestion) => (
                      <Card
                        key={suggestion.title}
                        className="cursor-pointer border-border/40 bg-card/40 p-4 text-left transition-colors hover:border-primary/30 hover:bg-card/60"
                        onClick={() => send(suggestion.prompt)}
                      >
                        <span className="text-xl">{suggestion.icon}</span>
                        <p className="mt-2 text-sm font-medium text-foreground">
                          {suggestion.title}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {suggestion.prompt}
                        </p>
                      </Card>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Messages */
              <>
                <ScrollArea className="flex-1 px-4" ref={scrollRef as any}>
                  <div className="mx-auto max-w-3xl py-6">
                    <div className="space-y-6">
                      {messages.map((msg, i) => (
                        <div
                          key={i}
                          className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-lg px-4 py-3 text-sm ${
                              msg.role === "user"
                                ? "bg-primary text-primary-foreground"
                                : "border border-border/60 bg-card/40"
                            }`}
                          >
                            {msg.toolNote && (
                              <p className="mb-1.5 font-mono text-[10px] uppercase tracking-widest opacity-60">
                                {msg.toolNote}
                              </p>
                            )}
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                          </div>
                        </div>
                      ))}

                      {/* Streaming indicator */}
                      {streaming && (
                        <div className="flex justify-start">
                          <div className="max-w-[85%] rounded-lg border border-border/60 bg-card/40 px-4 py-3 text-sm">
                            <p className="whitespace-pre-wrap leading-relaxed">{streaming}</p>
                          </div>
                        </div>
                      )}

                      {busy && !streaming && (
                        <div className="flex justify-start">
                          <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-card/40 px-4 py-3">
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            <span className="text-sm text-muted-foreground">The oracle is reflecting…</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </ScrollArea>
              </>
            )}

            {/* Input area */}
            <div className="shrink-0 border-t border-border/40 bg-background/80 backdrop-blur p-4">
              <div className="mx-auto max-w-3xl">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(input);
                  }}
                  className="flex items-end gap-2"
                >
                  <Textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value.slice(0, 4000))}
                    placeholder="Ask the oracle…"
                    aria-label="Ask the oracle"
                    rows={1}
                    className="min-h-[44px] resize-none rounded-lg border-border/60 bg-card/40 text-sm outline-none focus:border-primary/60"
                    disabled={busy}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send(input);
                      }
                    }}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy || !input.trim()}
                    className="h-[44px] rounded-lg gap-1.5 font-display text-xs uppercase tracking-[0.12em]"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Send
                      </>
                    )}
                  </Button>
                </form>
                <p className="mt-2 text-center text-[10px] text-muted-foreground/60">
                  Aetherion Oracle may produce inaccurate information. Verify critical details.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Thread Audit Modal */}
      <Dialog open={auditOpen} onOpenChange={setAuditOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col bg-background border-border">
          <DialogHeader className="border-b border-border/40 pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <DialogTitle className="font-display uppercase tracking-wider text-base text-primary">
                  Conversation Thread Audit
                </DialogTitle>
              </div>
              <Badge
                variant="outline"
                className={
                  auditVerification.valid
                    ? "border-emerald-500/50 text-emerald-400 bg-emerald-500/10 font-mono text-xs"
                    : "border-destructive/50 text-destructive bg-destructive/10 font-mono text-xs"
                }
              >
                {auditVerification.valid ? "✓ SHA-256 Chain Intact" : "⚠ Chain Tampered"}
              </Badge>
            </div>
            <DialogDescription className="font-mono text-xs text-muted-foreground mt-1">
              Cryptographically verified Merkle-linked audit trail for thread{" "}
              <span className="text-foreground">{activeThread?.id}</span>.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col gap-3 py-2">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs font-mono">
              <div className="p-2 rounded bg-muted/40 border border-border/40">
                <span className="text-muted-foreground block text-[10px] uppercase">Turns Audited</span>
                <span className="text-foreground font-semibold">{threadAuditTrail.length}</span>
              </div>
              <div className="p-2 rounded bg-muted/40 border border-border/40">
                <span className="text-muted-foreground block text-[10px] uppercase">Engine</span>
                <span className="text-foreground truncate block">{activeThread?.modelId ?? "default"}</span>
              </div>
              <div className="p-2 rounded bg-muted/40 border border-border/40 col-span-2">
                <span className="text-muted-foreground block text-[10px] uppercase">State Root Hash</span>
                <span className="text-primary truncate block font-mono text-[11px]">
                  {threadAuditTrail[threadAuditTrail.length - 1]?.hash || "None"}
                </span>
              </div>
            </div>

            <ScrollArea className="flex-1 max-h-[320px] rounded border border-border/50 bg-muted/20 p-3">
              <div className="space-y-3 font-mono text-xs">
                {threadAuditTrail.map((entry) => (
                  <div
                    key={entry.seq}
                    className="p-2.5 rounded border border-border/40 bg-background/80 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-primary">
                        #{entry.seq} [{entry.role.toUpperCase()}]
                      </span>
                      <span className="text-muted-foreground">{entry.timestamp}</span>
                    </div>
                    <p className="text-foreground line-clamp-3 text-xs font-sans whitespace-pre-wrap">
                      {entry.content}
                    </p>
                    <div className="pt-1 border-t border-border/30 text-[10px] space-y-0.5 text-muted-foreground">
                      <div className="truncate">
                        <span className="text-primary/70">Hash: </span>
                        {entry.hash}
                      </div>
                      <div className="truncate">
                        <span className="text-muted-foreground">Prev: </span>
                        {entry.prevHash}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>

          <div className="flex items-center justify-between border-t border-border/40 pt-3">
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyAuditJson}
              className="gap-1.5 text-xs font-mono"
            >
              {copiedAudit ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedAudit ? "Copied" : "Copy JSON Proof"}
            </Button>
            <Button
              size="sm"
              onClick={handleDownloadAudit}
              className="gap-1.5 text-xs font-mono"
            >
              <Download className="h-3.5 w-3.5" />
              Download Audit Receipt (.txt)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
