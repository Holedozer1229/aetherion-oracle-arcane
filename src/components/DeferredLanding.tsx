/**
 * Deferred below-fold loader — mounts children after idle / short timeout
 * so the hero paints first.
 */
import { Suspense, lazy, useEffect, useState, type ComponentType, type ReactNode } from "react";

function useDeferredMount(ms = 200) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const go = () => {
      if (!cancelled) setReady(true);
    };
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(go, { timeout: ms + 400 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const t = window.setTimeout(go, ms);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [ms]);
  return ready;
}

function SoftFallback({ h = "12rem" }: { h?: string }) {
  return (
    <div
      className="w-full animate-pulse rounded-md border border-violet-500/15 bg-violet-500/5"
      style={{ minHeight: h }}
      aria-hidden
    />
  );
}

function DeferredChunk({
  loader,
  height = "12rem",
  delayMs = 120,
}: {
  loader: () => Promise<{ default: ComponentType<any> }>;
  height?: string;
  delayMs?: number;
}) {
  const ready = useDeferredMount(delayMs);
  const Comp = useState(() => lazy(loader))[0];
  if (!ready) return <SoftFallback h={height} />;
  return (
    <Suspense fallback={<SoftFallback h={height} />}>
      <Comp />
    </Suspense>
  );
}

export function DeferredTerminal() {
  return (
    <DeferredChunk
      delayMs={0}
      height="28rem"
      loader={() => import("@/components/AetherionChatTerminal")}
    />
  );
}

export function DeferredTetra() {
  const ready = useDeferredMount(180);
  const Comp = useState(() => lazy(() => import("@/components/TetraPowMiner")))[0];
  if (!ready) return <SoftFallback h="10rem" />;
  return (
    <Suspense fallback={<SoftFallback h="10rem" />}>
      <Comp compact />
    </Suspense>
  );
}

export function DeferredWrap() {
  const ready = useDeferredMount(220);
  const Comp = useState(() => lazy(() => import("@/components/WrapConsole")))[0];
  if (!ready) return <SoftFallback h="10rem" />;
  return (
    <Suspense fallback={<SoftFallback h="10rem" />}>
      <Comp compact />
    </Suspense>
  );
}

export function DeferredHelm() {
  return (
    <DeferredChunk
      delayMs={280}
      height="16rem"
      loader={() => import("@/components/helm/HelmDashboard")}
    />
  );
}

export function DeferredUruu() {
  return (
    <DeferredChunk
      delayMs={320}
      height="14rem"
      loader={() => import("@/components/UruuShowcase")}
    />
  );
}

export function DeferredGalactic({ children }: { children?: ReactNode }) {
  const ready = useDeferredMount(400);
  const Comp = useState(() => lazy(() => import("@/components/GalacticBackground")))[0];
  if (!ready) {
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_hsl(270_40%_12%)_0%,_hsl(260_50%_4%)_55%,_#040308_100%)]"
      />
    );
  }
  return (
    <Suspense
      fallback={
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_hsl(270_40%_12%)_0%,_hsl(260_50%_4%)_55%,_#040308_100%)]"
        />
      }
    >
      <Comp />
      {children}
    </Suspense>
  );
}
