/**
 * Deferred below-fold loader — mounts children only when near the viewport
 * so the hero paints first and heavy widgets never wake the main thread early.
 */
import {
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MessageSquareQuote } from "lucide-react";
import { Button } from "@/components/ui/button";

function useNearViewport(rootMargin = "120px") {
  const ref = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, rootMargin]);

  return { ref, near };
}

function SoftFallback({ h = "12rem" }: { h?: string }) {
  return (
    <div
      className="w-full animate-pulse border border-primary/15 bg-primary/[0.04]"
      style={{ minHeight: h }}
      aria-hidden
    />
  );
}

function DeferredChunk({
  loader,
  height = "12rem",
  rootMargin = "160px",
}: {
  loader: () => Promise<{ default: ComponentType<any> }>;
  height?: string;
  rootMargin?: string;
}) {
  const { ref, near } = useNearViewport(rootMargin);
  const Comp = useState(() => lazy(loader))[0];
  return (
    <div ref={ref}>
      {!near ? (
        <SoftFallback h={height} />
      ) : (
        <Suspense fallback={<SoftFallback h={height} />}>
          <Comp />
        </Suspense>
      )}
    </div>
  );
}

/** Landing Caduceus — link out; do not mount the chat bundle on `/`. */
export function DeferredTerminal() {
  return (
    <div className="mx-auto max-w-xl text-center">
      <Button
        asChild
        size="lg"
        className="h-12 bg-primary font-display text-xs tracking-[0.18em] text-primary-foreground hover:bg-primary/90"
      >
        <Link to="/chat">
          <MessageSquareQuote className="mr-2 h-4 w-4" />
          Open Caduceus
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </Button>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Terminal loads on /chat only — keeps the landing paint light.
      </p>
    </div>
  );
}

export function DeferredTetra() {
  return (
    <DeferredChunk
      height="10rem"
      rootMargin="80px"
      loader={() => import("@/components/TetraPowMiner").then((m) => ({ default: () => <m.default compact /> }))}
    />
  );
}

export function DeferredWrap() {
  return (
    <DeferredChunk
      height="10rem"
      rootMargin="80px"
      loader={() => import("@/components/WrapConsole").then((m) => ({ default: () => <m.default compact /> }))}
    />
  );
}

export function DeferredHelm() {
  return (
    <DeferredChunk
      height="16rem"
      rootMargin="60px"
      loader={() => import("@/components/helm/HelmDashboard")}
    />
  );
}

export function DeferredUruu() {
  return (
    <DeferredChunk
      height="14rem"
      rootMargin="60px"
      loader={() => import("@/components/UruuShowcase")}
    />
  );
}

/** CSS-only nebula for landing — no canvas matrix rain. */
export function DeferredGalactic({ children }: { children?: ReactNode }) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 20% 30%, hsl(186 100% 50% / 0.10), transparent 55%)," +
              "radial-gradient(ellipse at 80% 20%, hsl(320 100% 55% / 0.10), transparent 55%)," +
              "radial-gradient(ellipse at 50% 90%, hsl(278 100% 55% / 0.12), transparent 60%)," +
              "radial-gradient(ellipse at 50% 50%, hsl(260 60% 4% / 0.55), hsl(260 60% 2% / 0.95) 80%)",
          }}
        />
        <div className="absolute -top-40 -left-40 h-[36rem] w-[36rem] rounded-full bg-[hsl(186_100%_50%/0.08)] blur-[120px]" />
        <div className="absolute top-1/3 -right-48 h-[32rem] w-[32rem] rounded-full bg-[hsl(320_100%_55%/0.08)] blur-[120px]" />
      </div>
      {children}
    </>
  );
}
