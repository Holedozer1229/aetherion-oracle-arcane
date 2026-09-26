import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { WINDFALL_PAGE_PATH, WINDFALL_STATUS_PATH, type WindfallStatus } from "@/lib/windfallHunt";

/** One-tap windfall whisper on landing hero — live counter from windfall-status.json */
export function WindfallHeroWhisper() {
  const [status, setStatus] = useState<WindfallStatus | null>(null);

  useEffect(() => {
    fetch(WINDFALL_STATUS_PATH)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setStatus(j as WindfallStatus | null))
      .catch(() => setStatus(null));
  }, []);

  if (!status) {
    return (
      <Link
        to={WINDFALL_PAGE_PATH}
        className="mt-2 inline-flex items-center gap-1 font-mono text-[9px] tracking-wider text-amber-400/50 transition hover:text-amber-300/80"
        data-testid="windfall-hero-whisper"
      >
        <Sparkles className="h-2.5 w-2.5" />
        windfall oracle · spin honest micro-dust
      </Link>
    );
  }

  return (
    <Link
      to={WINDFALL_PAGE_PATH}
      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/5 px-2.5 py-1 font-mono text-[9px] tracking-wider text-amber-300/70 transition hover:border-amber-400/40 hover:text-amber-200"
      data-testid="windfall-hero-whisper"
    >
      <Sparkles className="h-2.5 w-2.5 animate-pulse" />
      ~${status.netRecoverableUsd.toFixed(0)} micro-dust · spin roulette →
    </Link>
  );
}
