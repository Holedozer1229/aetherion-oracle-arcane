import { useEffect, useState } from "react";
import { AlertTriangle, Server } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Status {
  configured: boolean;
  model?: string;
  provider?: string;
  message?: string;
}

/**
 * Surfaces only when the on-origin Caduceus LLM is unavailable.
 * Under normal operation Caduceus is always configured — no outside AI keys needed.
 */
export default function SelfContainedLlmBanner({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.functions.invoke<Status>("llm-status");
        if (alive && data) setStatus(data);
      } catch {
        if (alive) setStatus({ configured: false, message: "Caduceus status unavailable." });
      }
    })();
    return () => { alive = false; };
  }, []);

  if (!status || status.configured || dismissed) return null;

  return (
    <div className={`relative border border-amber-400/40 bg-amber-500/10 text-amber-100 rounded-lg ${compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm"}`}>
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="font-semibold flex items-center gap-2">
            <Server className="w-3.5 h-3.5" /> Caduceus LLM unavailable
          </div>
          <p className="opacity-90 mt-1">
            {status.message ?? "The on-origin Caduceus engine could not be reached. Tarot, chat, and dream features may be limited until it recovers."}
          </p>
          <div className="mt-2">
            <button
              onClick={() => setDismissed(true)}
              className="opacity-70 hover:opacity-100 underline-offset-2 hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
