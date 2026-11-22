/**
 * Root `/` gate — opens with user onboarding and intro and proceeds to chat interface.
 * Supports desktop (Electron/Capacitor) and web with seamless mode switching.
 */
import { Suspense, lazy, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import OnboardingOverlay from "@/components/OnboardingOverlay";
import { Sparkles, Bot, Radio, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

const Chat = lazy(() => import("./Chat"));
const AgenticAssemblyChat = lazy(() => import("./AgenticAssemblyChat"));
const Index = lazy(() => import("./Index"));
const PublicHome = lazy(() => import("@/components/PublicHome"));

function BootFallback() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-background"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

export default function Home() {
  const isDesktop =
    typeof window !== "undefined" &&
    (window.location.protocol === "file:" ||
      navigator.userAgent.includes("Electron") ||
      Boolean(
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
          .Capacitor?.isNativePlatform?.()
      ));

  const [session, setSession] = useState<Session | null | undefined>(() => (isDesktop ? null : undefined));
  const [showIntro, setShowIntro] = useState(false);

  // Determine view: default to flagship conversational chat oracle
  const [viewMode, setViewMode] = useState<"chat" | "agentic" | "oracle" | "landing">(() => {
    const saved = localStorage.getItem("aetherion.home.mode");
    if (saved === "chat" || saved === "oracle" || saved === "agentic" || saved === "landing") return saved;
    return "chat";
  });

  useEffect(() => {
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (alive && data?.session) setSession(data.session);
      })
      .catch(() => {
        if (alive) setSession(null);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      if (alive) setSession(s);
    });
    const fallbackTimer = setTimeout(() => {
      if (alive) setSession((s) => (s === undefined ? null : s));
    }, 1500);
    return () => {
      alive = false;
      clearTimeout(fallbackTimer);
      sub.subscription.unsubscribe();
    };
  }, []);

  // Check if onboarding/intro has been completed
  useEffect(() => {
    try {
      const seen = localStorage.getItem("aetherion.intro.seen");
      if (!seen && isDesktop) {
        setShowIntro(true);
      }
    } catch {
      // fallback
    }
  }, [isDesktop]);

  if (session === undefined) return <BootFallback />;

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      {/* Onboarding and Intro Overlay */}
      <OnboardingOverlay
        userId={session?.user?.id ?? null}
        forceOpen={showIntro}
        onClose={() => setShowIntro(false)}
        onProceedToChat={() => {
          setShowIntro(false);
          if (viewMode === "landing") setViewMode("agentic");
        }}
      />

      {/* Floating Mode Switcher & Intro Button */}
      <div className="fixed top-2 right-4 z-50 flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-black/85 px-3 py-1 shadow-lg backdrop-blur-md text-xs">
        <button
          onClick={() => setShowIntro(true)}
          className="flex items-center gap-1 text-[11px] font-mono text-amber-300 hover:text-amber-100 transition-colors pr-2 border-r border-border/40"
          title="Replay Spooky Action Math & Sovereign Intro"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>Intro & Math</span>
        </button>

        <button
          onClick={() => {
            setViewMode("chat");
            localStorage.setItem("aetherion.home.mode", "chat");
          }}
          className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            viewMode === "chat"
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Sparkles className="h-3 w-3 text-cyan-400" />
          <span>Oracle Chat</span>
        </button>

        <button
          onClick={() => {
            setViewMode("agentic");
            localStorage.setItem("aetherion.home.mode", "agentic");
          }}
          className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            viewMode === "agentic"
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Bot className="h-3 w-3" />
          <span>Assembly Studio</span>
        </button>

        <button
          onClick={() => {
            setViewMode("oracle");
            localStorage.setItem("aetherion.home.mode", "oracle");
          }}
          className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            viewMode === "oracle"
              ? "bg-purple-500/20 text-purple-300 border border-purple-500/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Radio className="h-3 w-3" />
          <span>Divination Codex</span>
        </button>

        {!isDesktop && (
          <button
            onClick={() => {
              setViewMode("landing");
              localStorage.setItem("aetherion.home.mode", "landing");
            }}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
              viewMode === "landing"
                ? "bg-white/10 text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Compass className="h-3 w-3" />
            <span>Portal</span>
          </button>
        )}
      </div>

      {/* Main Content Area */}
      <Suspense fallback={<BootFallback />}>
        {viewMode === "chat" && <Chat />}
        {viewMode === "agentic" && <AgenticAssemblyChat />}
        {viewMode === "oracle" && <Index />}
        {viewMode === "landing" && (
          <PublicHome hasSession={Boolean(session)} />
        )}
      </Suspense>
    </div>
  );
}
