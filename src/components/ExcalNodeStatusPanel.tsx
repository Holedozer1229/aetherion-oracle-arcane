import { useCallback, useEffect, useRef, useState } from "react";
import { Globe2, LoaderCircle, Network, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EXCAL_P2P_ADDRESS,
  EXCAL_STATUS_URL,
  fetchExcalNodeStatus,
  type ExcalNodeStatus,
} from "@/lib/excalNodeStatus";

const REFRESH_INTERVAL_MS = 30_000;

type PanelState =
  | { phase: "loading" }
  | { phase: "ready"; status: ExcalNodeStatus; fetchedAt: number }
  | { phase: "unavailable"; reason: string; fetchedAt: number };

function shortHash(value: string) {
  return value.length > 24 ? `${value.slice(0, 16)}…${value.slice(-8)}` : value;
}

function StatusRow({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3">
      <span className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{label}</span>
      <span className={`text-right text-xs text-slate-200 ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

/**
 * EXCAL Public Node status panel.
 *
 * Reads only the public read-only HTTPS status endpoint. The node's
 * unauthenticated JSON-RPC on 127.0.0.1:9432 is never exposed to or
 * called from the browser. Until the VPS status service is deployed and
 * returns valid data, the panel honestly reports "deployment pending"
 * and shows unknown values as "—", never as fabricated zeros.
 */
export function ExcalNodeStatusPanel() {
  const [state, setState] = useState<PanelState>({ phase: "loading" });
  const [lastSuccessAt, setLastSuccessAt] = useState<number | null>(null);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const result = await fetchExcalNodeStatus();
      if (result.kind === "ok") {
        setState({ phase: "ready", status: result.status, fetchedAt: result.fetchedAt });
        setLastSuccessAt(result.fetchedAt);
      } else {
        setState({ phase: "unavailable", reason: result.reason, fetchedAt: result.fetchedAt });
      }
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const connected = state.phase === "ready" && state.status.online;

  return (
    <section
      aria-label="EXCAL public node status"
      className="mt-5 overflow-hidden rounded-2xl border border-cyan-200/[0.12] bg-[#0b1220]/85"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] p-2 text-cyan-200">
            <Server className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-medium tracking-wide text-slate-100">EXCAL Public Node</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Read-only public status · refreshes every 30 seconds
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                state.phase === "loading"
                  ? "bg-amber-300"
                  : connected
                    ? "bg-emerald-400"
                    : "bg-slate-500"
              }`}
            />
            <span className="text-[10px] uppercase tracking-[0.14em] text-slate-300">
              {state.phase === "loading"
                ? "Checking"
                : connected
                  ? "Node online"
                  : "Node not connected"}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={state.phase === "loading"}
            className="h-8 border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${state.phase === "loading" ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {state.phase === "loading" && (
        <div className="flex items-center gap-3 px-5 py-8 text-sm text-slate-500">
          <LoaderCircle className="h-4 w-4 animate-spin text-cyan-200" /> Contacting public status endpoint…
        </div>
      )}

      {state.phase === "unavailable" && (
        <div className="px-5 py-6">
          <p className="text-sm text-slate-300">Node not connected — deployment pending.</p>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            The public status endpoint is not reachable yet, so height, tip hash, peers, and sync
            state are unknown — not zero. {state.reason}
          </p>
        </div>
      )}

      {state.phase === "ready" && (
        <div className="divide-y divide-white/[0.05]">
          <StatusRow label="Network" value={state.status.network} />
          <StatusRow
            label="Block height"
            value={state.status.online ? state.status.height.toLocaleString() : "Unknown (node offline)"}
          />
          <StatusRow
            label="Tip hash"
            value={state.status.tipHash ? shortHash(state.status.tipHash) : "Unknown"}
          />
          <StatusRow
            label="Peers"
            value={state.status.online ? state.status.peerCount.toString() : "Unknown (node offline)"}
          />
          <StatusRow label="Sync status" value={state.status.syncStatus} mono={false} />
          <StatusRow
            label="Node report time"
            value={new Date(state.status.updatedAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "medium",
            })}
            mono={false}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-white/[0.07] px-5 py-3 text-[10px] uppercase tracking-[0.14em] text-slate-600">
        <span className="inline-flex items-center gap-2">
          <Network className="h-3.5 w-3.5 text-cyan-300/60" /> P2P: {EXCAL_P2P_ADDRESS}
        </span>
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300/60" /> Public read-only API · node RPC never exposed
        </span>
        <span className="inline-flex items-center gap-2">
          <Globe2 className="h-3.5 w-3.5 text-violet-300/60" />
          {lastSuccessAt
            ? `Last successful update ${new Date(lastSuccessAt).toLocaleTimeString()}`
            : "No successful update yet"}
        </span>
      </div>
      <p className="sr-only">Status source: {EXCAL_STATUS_URL}</p>
    </section>
  );
}
