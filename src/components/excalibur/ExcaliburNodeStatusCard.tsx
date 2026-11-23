import React, { useEffect, useState } from "react";
import { excaliburGet } from "@/lib/excaliburRpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, ShieldCheck, RefreshCw, Cpu, Wifi, WifiOff, Layers } from "lucide-react";

interface NodeState {
  online: boolean;
  blockCount: number;
  peerCount: number;
  readOnly: boolean;
  lastChecked: string;
}

export const ExcaliburNodeStatusCard: React.FC = () => {
  const [nodeState, setNodeState] = useState<NodeState>({
    online: false,
    blockCount: 0,
    peerCount: 0,
    readOnly: true,
    lastChecked: "",
  });
  const [loading, setLoading] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const [count, peers] = await Promise.all([
        excaliburGet.blockCount().catch(() => 0),
        excaliburGet.peerInfo().catch(() => []),
      ]);

      setNodeState({
        online: typeof count === "number" && count > 0,
        blockCount: typeof count === "number" ? count : 0,
        peerCount: Array.isArray(peers) ? peers.length : 0,
        readOnly: true, // safe default per protocol requirements
        lastChecked: new Date().toLocaleTimeString(),
      });
    } catch {
      setNodeState((prev) => ({
        ...prev,
        online: false,
        lastChecked: new Date().toLocaleTimeString(),
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const timer = setInterval(fetchStatus, 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="p-3 rounded-xl border border-cyan-900/50 bg-[#0b101c] text-xs space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold text-slate-200">
          <Cpu className="h-4 w-4 text-cyan-400" />
          <span>Excalibur Node RPC</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 font-mono ${
              nodeState.online
                ? "border-emerald-500/40 text-emerald-400 bg-emerald-950/20"
                : "border-amber-500/40 text-amber-400 bg-amber-950/20"
            }`}
          >
            {nodeState.online ? "ONLINE" : "STANDALONE"}
          </Badge>
          <Badge
            variant="outline"
            className="text-[10px] px-1.5 py-0 font-mono border-blue-500/40 text-blue-300 bg-blue-950/20"
          >
            READ-ONLY
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2 rounded-lg bg-[#0e1626] border border-cyan-950/60 flex items-center justify-between">
          <span className="text-muted-foreground flex items-center gap-1">
            <Layers className="h-3 w-3 text-cyan-400" /> Height:
          </span>
          <span className="font-mono font-bold text-slate-200">
            {nodeState.online ? nodeState.blockCount.toLocaleString() : "Syncing"}
          </span>
        </div>
        <div className="p-2 rounded-lg bg-[#0e1626] border border-cyan-950/60 flex items-center justify-between">
          <span className="text-muted-foreground flex items-center gap-1">
            {nodeState.online ? <Wifi className="h-3 w-3 text-emerald-400" /> : <WifiOff className="h-3 w-3 text-muted-foreground" />}
            Peers:
          </span>
          <span className="font-mono font-bold text-slate-200">
            {nodeState.peerCount}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-cyan-950/80">
        <span>Updated: {nodeState.lastChecked || "just now"}</span>
        <button
          onClick={fetchStatus}
          disabled={loading}
          className="hover:text-cyan-300 flex items-center gap-1 transition-colors"
        >
          <RefreshCw className={`h-2.5 w-2.5 ${loading ? "animate-spin text-cyan-400" : ""}`} /> Refresh
        </button>
      </div>
    </div>
  );
};
