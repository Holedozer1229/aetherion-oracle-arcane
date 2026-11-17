/**
 * Auditable Oracle Agent Interface
 *
 * A dedicated chat page where every message, system event, and model
 * response is recorded in a hash-chained audit trail.  The trail can be
 * verified for integrity and exported as a plain-text compliance artifact.
 *
 * Design principles:
 * - Every turn is immutable once recorded.
 * - The audit panel is always visible — no hidden history.
 * - Export produces a self-verifying report with chain proof.
 * - The interface is read-only for audit entries (no edit, no delete).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BadgeCheck,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  Send,
  Shield,
  ShieldAlert,
  Terminal,
  X,
} from "lucide-react";
import { PageHead } from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import {
  type AuditEntry,
  createAuditEntry,
  downloadAuditTrail,
  genesisEntry,
  verifyChain,
} from "@/lib/auditTrail";
import { DEFAULT_ORACLE_MODEL, ORACLE_MODELS } from "@/lib/oracleModels";
import { runCaduceusAgent } from "@/lib/aetherionCaduceusAgent";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  toolNote?: string;
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are AETHERION — the auditable oracle agent. Every response you give is permanently recorded in an immutable audit trail. Answer with precision and substance: name the mechanism, then the meaning. Never sycophantic, never padded. No medical, legal, or financial advice.`;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function OracleAgent() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Audit trail state
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>([]);
  const [sessionId] = useState(() =>
    `ora-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState("");
  const [modelId, setModelId] = useState(DEFAULT_ORACLE_MODEL);
  const [hasSession, setHasSession] = useState(false);

  // Audit panel toggle (mobile)
  const [showAudit, setShowAudit] = useState(false);

  const model = useMemo(
    () => ORACLE_MODELS.find((m) => m.id === modelId) ?? ORACLE_MODELS[0],
    [modelId],
  );

  const chainValid = useMemo(() => verifyChain(auditTrail), [auditTrail]);

  // -----------------------------------------------------------------------
  // Auth check
  // -----------------------------------------------------------------------

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) =>
      setHasSession(Boolean(s)),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  // -----------------------------------------------------------------------
  // Initialise audit trail on mount
  // -----------------------------------------------------------------------

  useEffect(() => {
    const entry = genesisEntry(sessionId);
    setAuditTrail([entry]);
  }, [sessionId]);

  // -----------------------------------------------------------------------
  // Auto-scroll
  // -----------------------------------------------------------------------

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, streaming]);

  // -----------------------------------------------------------------------
  // Helpers
  // -----------------------------------------------------------------------

  const appendAudit = useCallback(
    (role: AuditEntry["role"], content: string, meta?: Record<string, unknown>) => {
      setAuditTrail((prev) => {
        const last = prev[prev.length - 1];
        const next = createAuditEntry(
          prev.length,
          role,
          content,
          last?.hash ?? "0".repeat(64),
          meta,
        );
        return [...prev, next];
      });
    },
    [],
  );

  // -----------------------------------------------------------------------
  // Send message
  // -----------------------------------------------------------------------

  const send = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setInput("");

    // Record user message
    const userMsg: ChatMessage = { role: "user", content: question };
    setMessages((prev) => [...prev, userMsg]);
    appendAudit("user", question, { model: modelId });

    setBusy(true);
    setStreaming("");

    try {
      // On-host engine — deterministic, no account needed
      if (model.local) {
        const turn = runCaduceusAgent(question);
        const toolNote = turn.tools.map((t) => t.id).join(" · ") || "caduceus";
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: turn.text, toolNote },
        ]);
        appendAudit("assistant", turn.text, { model: modelId, toolNote });
        return;
      }

      // Remote model — requires sign-in
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        const errMsg =
          "Remote oracle requires sign-in. Switch to Caduceus (on-host) or sign in.";
        setMessages((prev) => [...prev, { role: "assistant", content: errMsg, toolNote: "sign-in required" }]);
        appendAudit("system", errMsg, { model: modelId });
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
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: assistantContent,
          toolNote: model.label,
        },
      ]);
      appendAudit("assistant", assistantContent, { model: modelId });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Something broke in the link.";
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: errMsg, toolNote: "error" },
      ]);
      appendAudit("system", `Error: ${errMsg}`, { model: modelId });
    } finally {
      setStreaming("");
      setBusy(false);
    }
  };

  // -----------------------------------------------------------------------
  // Export
  // -----------------------------------------------------------------------

  const handleExport = () => {
    downloadAuditTrail(auditTrail, `oracle-agent-${sessionId}`);
  };

  const handleClear = () => {
    if (!window.confirm("Clear the conversation? The audit trail is preserved.")) return;
    setMessages([]);
    setStreaming("");
    appendAudit("system", "Conversation cleared by user.");
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  return (
    <>
      <PageHead
        title="Oracle Agent — Auditable Interface"
        description="Every oracle interaction is recorded in an immutable, hash-chained audit trail."
        path="/oracle-agent"
      />

      <div className="min-h-screen bg-background text-foreground">
        {/* Header */}
        <header className="border-b border-border/60 bg-background/80 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3">
              <Shield className="h-5 w-5 text-primary" aria-hidden="true" />
              <div>
                <h1 className="font-display text-sm uppercase tracking-[0.18em] text-primary">
                  Oracle Agent
                </h1>
                <p className="text-[10px] text-muted-foreground">
                  Auditable · Immutable · Exportable
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Chain integrity badge */}
              {chainValid.valid ? (
                <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
                  <BadgeCheck className="h-3 w-3" /> Chain valid
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 border-red-500/40 bg-red-500/10 text-red-300">
                  <ShieldAlert className="h-3 w-3" /> Chain broken
                </Badge>
              )}

              <Badge variant="outline" className="font-mono text-[10px]">
                {sessionId}
              </Badge>

              <Button
                size="sm"
                variant="outline"
                onClick={handleExport}
                disabled={auditTrail.length < 2}
                className="gap-1.5 text-[11px]"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={handleClear}
                disabled={messages.length === 0}
                className="text-[11px] text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" /> Clear
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAudit((v) => !v)}
                className="lg:hidden text-[11px]"
              >
                <FileText className="h-3.5 w-3.5" /> Audit
              </Button>
            </div>
          </div>
        </header>

        {/* Main content */}
        <div className="mx-auto flex max-w-7xl gap-4 px-4 py-6">
          {/* Chat panel */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Model selector */}
            <div className="mb-3 flex items-center gap-3">
              <label className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                <Terminal className="h-3.5 w-3.5 text-primary" />
                Engine
                <select
                  value={modelId}
                  onChange={(e) => {
                    setModelId(e.target.value);
                    appendAudit("system", `Model changed to: ${e.target.value}`, {
                      model: e.target.value,
                    });
                  }}
                  className="border border-border bg-background px-2 py-1 font-mono text-[11px] text-foreground outline-none focus:border-primary/60"
                >
                  {ORACLE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                      {m.local ? "" : hasSession ? "" : " (sign in)"}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-[10px] text-muted-foreground">{model.blurb}</p>
            </div>

            {/* Messages */}
            <Card className="flex-1 overflow-hidden border-border/60 bg-card/40">
              <ScrollArea className="h-[60vh] p-4">
                <div ref={scrollRef} className="space-y-4">
                  {messages.length === 0 && !busy && (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                      <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">
                        Start a conversation. Every exchange is permanently recorded.
                      </p>
                      <p className="text-[11px] text-muted-foreground/60">
                        Try: <em>what is the Caduceus seal?</em> ·{" "}
                        <em>explain the lattice petition</em>
                      </p>
                    </div>
                  )}

                  {messages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-sm border px-3 py-2 text-sm ${
                          msg.role === "user"
                            ? "border-primary/30 bg-primary/5 text-foreground"
                            : "border-border/60 bg-background/40 text-foreground/95"
                        }`}
                      >
                        {msg.toolNote && (
                          <p className="mb-1 font-mono text-[10px] uppercase tracking-widest text-primary/70">
                            {msg.toolNote}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        <p className="mt-1 font-mono text-[9px] text-muted-foreground/50">
                          {new Date(
                            auditTrail.find(
                              (a) =>
                                a.content === msg.content &&
                                a.role === msg.role,
                            )?.timestamp ?? Date.now(),
                          ).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))}

                  {streaming && (
                    <div className="flex justify-start">
                      <div className="max-w-[80%] rounded-sm border border-border/60 bg-background/40 px-3 py-2 text-sm">
                        <p className="whitespace-pre-wrap text-foreground/95">{streaming}</p>
                      </div>
                    </div>
                  )}

                  {busy && !streaming && (
                    <div className="flex justify-start">
                      <p className="flex items-center gap-2 text-primary">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> reflecting…
                      </p>
                    </div>
                  )}
                </div>
              </ScrollArea>

              <Separator />

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(input);
                }}
                className="flex items-end gap-2 p-3"
              >
                <Textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value.slice(0, 4000))}
                  placeholder="Ask the oracle…"
                  aria-label="Ask the oracle agent"
                  rows={2}
                  className="resize-none text-sm outline-none focus:border-primary/60"
                  disabled={busy}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={busy || !input.trim()}
                  className="h-10 self-end gap-1.5 font-display text-[11px] uppercase tracking-[0.14em]"
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </Button>
              </form>
            </Card>

            <p className="mt-2 text-[10px] text-muted-foreground">
              Full chat history with voice and artifacts →{" "}
              <Link to="/chat" className="text-primary underline underline-offset-2">
                /chat
              </Link>{" "}
              ·{" "}
              <Link to="/oracle" className="text-primary underline underline-offset-2">
                Direct oracle
              </Link>
            </p>
          </div>

          {/* Audit panel — desktop always visible, mobile toggle */}
          <div
            className={`lg:block ${
              showAudit ? "block" : "hidden"
            } w-full shrink-0 lg:w-80 xl:w-96`}
          >
            <Card className="sticky top-4 border-border/60 bg-card/40">
              <div className="border-b border-border/60 p-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-primary">
                    Audit Trail
                  </h2>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    {auditTrail.length} entries
                  </span>
                </div>
              </div>

              <ScrollArea className="h-[70vh]">
                <div className="space-y-0 p-2">
                  {auditTrail.map((entry, i) => (
                    <AuditEntryRow key={i} entry={entry} />
                  ))}
                </div>
              </ScrollArea>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Audit entry row component
// ---------------------------------------------------------------------------

function AuditEntryRow({ entry }: { entry: AuditEntry }) {
  const roleColor =
    entry.role === "user"
      ? "text-cyan-300"
      : entry.role === "assistant"
        ? "text-purple-300"
        : "text-amber-300";

  const roleIcon =
    entry.role === "user" ? (
      <MessageSquare className="h-3 w-3" />
    ) : entry.role === "assistant" ? (
      <Terminal className="h-3 w-3" />
    ) : (
      <AlertTriangle className="h-3 w-3" />
    );

  return (
    <div className="group border-b border-border/30 px-2 py-2 last:border-0">
      <div className="flex items-center gap-1.5">
        <span className={roleColor}>{roleIcon}</span>
        <span className={`font-mono text-[10px] uppercase tracking-wider ${roleColor}`}>
          {entry.role}
        </span>
        <span className="ml-auto font-mono text-[9px] text-muted-foreground/50">
          #{entry.seq}
        </span>
      </div>
      <p className="mt-0.5 line-clamp-2 text-[11px] text-foreground/80">
        {entry.content}
      </p>
      <div className="mt-0.5 flex items-center gap-2">
        <span className="font-mono text-[8px] text-muted-foreground/40">
          {new Date(entry.timestamp).toLocaleTimeString()}
        </span>
        <span className="font-mono text-[8px] text-muted-foreground/30 truncate">
          {entry.hash.slice(0, 16)}…
        </span>
      </div>
    </div>
  );
}
