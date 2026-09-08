/**
 * Landing oracle chat — the original Aetherion chat terminal, embedded on `/`.
 * Mounts only once the section scrolls into view so the landing critical path
 * stays light, then loads the real terminal bundle.
 */
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { MessageSquareQuote } from "lucide-react";

const AetherionChatTerminal = lazy(() => import("@/components/AetherionChatTerminal"));

export default function LandingOracleChat() {
  const ref = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || mount) return;
    if (typeof IntersectionObserver === "undefined") {
      setMount(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMount(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [mount]);

  return (
    <section
      ref={ref}
      aria-labelledby="landing-oracle-heading"
      className="mx-auto w-full max-w-3xl space-y-3"
    >
      <div className="flex items-center justify-center gap-2">
        <MessageSquareQuote className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2
          id="landing-oracle-heading"
          className="font-display text-xs uppercase tracking-[0.18em] text-primary"
        >
          Ask Aetherion
        </h2>
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        The original oracle terminal — on-host Caduceus reasoning, no signup.
      </p>
      <div className="border border-primary/20 bg-background/50 p-2 backdrop-blur-sm sm:p-3">
        <Suspense
          fallback={
            <div
              className="h-64 w-full animate-pulse border border-primary/15 bg-primary/[0.04]"
              role="status"
              aria-label="Loading oracle"
            />
          }
        >
          {mount ? (
            <AetherionChatTerminal />
          ) : (
            <div
              className="h-64 w-full border border-primary/15 bg-primary/[0.03]"
              aria-hidden
            />
          )}
        </Suspense>
      </div>
    </section>
  );
}
