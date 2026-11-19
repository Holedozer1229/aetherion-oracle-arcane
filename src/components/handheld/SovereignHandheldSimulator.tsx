// src/components/handheld/SovereignHandheldSimulator.tsx
// Interactive Sovereign Handheld (APO-01 / Aetherion Lex) Hardware Simulator
import React, { useState, useEffect } from "react";
import {
  Shield,
  ShieldAlert,
  Mic,
  MicOff,
  Wifi,
  WifiOff,
  Cpu,
  Radio,
  Lock,
  Unlock,
  BatteryCharging,
  Flame,
  FileCheck2,
  Copy,
  Download,
  Terminal,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

interface AuditTurn {
  turnIndex: number;
  role: "user" | "oracle";
  content: string;
  sha256Hash: string;
  timestamp: string;
}

export function SovereignHandheldSimulator() {
  // Physical Hardware Switch States
  const [micCutoff, setMicCutoff] = useState<boolean>(true); // true = physical circuit broken (0V)
  const [rfCutoff, setRfCutoff] = useState<boolean>(true);   // true = air-gapped Faraday isolation
  const [tamperMeshIntact, setTamperMeshIntact] = useState<boolean>(true);
  const [quantumMode, setQuantumMode] = useState<boolean>(false);

  // Live Hardware Telemetry
  const [npuLoad, setNpuLoad] = useState<number>(14);
  const [tempC, setTempC] = useState<number>(38.4);
  const [batteryPct, setBatteryPct] = useState<number>(96);
  const [qrngEntropy, setQrngEntropy] = useState<string>("0x7F2A...9C1D");

  // Interaction State
  const [prompt, setPrompt] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [turns, setTurns] = useState<AuditTurn[]>([
    {
      turnIndex: 0,
      role: "oracle",
      content:
        "AETHERION APO-01 SOVEREIGN OS v1.0.4 BOOTED.\nHardware Enclave: SECURE.\nAir-gap Status: COMPLETE (Physical Cutoff Active).\nReady for confidential M&A and boardroom deliberation.",
      sha256Hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [stateRoot, setStateRoot] = useState<string>(
    "7a9f0b1c2e4d6f8a3b5c7d9e1f2a4b6c8e0d2f4a6b8c0e2d4f6a8b0c2d4e6f8a"
  );

  // Sample real-time QRNG entropy simulation
  useEffect(() => {
    const interval = setInterval(() => {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      setQrngEntropy(`0x${hex.toUpperCase()}`);

      // Natural micro fluctuations in temperature & NPU idle
      setTempC((prev) => +(38.0 + Math.random() * 0.8).toFixed(1));
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const simpleSha256 = async (text: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const handleSimulateInference = async (customPrompt?: string) => {
    const textToRun = customPrompt || prompt;
    if (!textToRun.trim() || isProcessing) return;

    if (!tamperMeshIntact) {
      toast.error("TAMPER TRIP ACTIVATED: Cryptographic master key zeroized. System locked.");
      return;
    }

    setIsProcessing(true);
    setNpuLoad(88);
    setTempC(46.2);

    const userHash = await simpleSha256(textToRun + Date.now());
    const userTurn: AuditTurn = {
      turnIndex: turns.length,
      role: "user",
      content: textToRun,
      sha256Hash: userHash,
      timestamp: new Date().toISOString(),
    };

    setTurns((prev) => [...prev, userTurn]);
    setPrompt("");

    setTimeout(async () => {
      let oracleText = "";
      if (textToRun.toLowerCase().includes("m&a") || textToRun.toLowerCase().includes("merger")) {
        oracleText =
          "[OFFLINE NPU ANALYSIS - CONFIDENTIAL M&A]\nTarget Valuation: $740M. Key Antitrust Clause §4.2: High risk of Hart-Scott-Rodino Second Request if asset overlap exceeds 18%. Recommendation: Include a reverse break-up fee collar of 4.5% ($33.3M) to balance regulatory delay risk.";
      } else if (textToRun.toLowerCase().includes("board") || textToRun.toLowerCase().includes("fiduciary")) {
        oracleText =
          "[BOARDROOM DELIBERATION RECORD]\nDeliberation verified under Delaware General Corporation Law § 141(a). Business Judgment Rule protection requires documenting that all material directors reviewed fairness opinions before final vote. Merkle receipt anchored locally.";
      } else {
        oracleText = `[SOVEREIGN LOCAL INFERENCE]\nCompleted offline tensor inference on Hailo-8 NPU (16.4 tokens/sec). All weights kept in encrypted LPDDR5x enclave. Zero telemetry transmitted to cloud hosts.`;
      }

      const oracleHash = await simpleSha256(oracleText + userHash);
      const oracleTurn: AuditTurn = {
        turnIndex: turns.length + 1,
        role: "oracle",
        content: oracleText,
        sha256Hash: oracleHash,
        timestamp: new Date().toISOString(),
      };

      const newRoot = await simpleSha256(stateRoot + oracleHash);
      setStateRoot(newRoot);
      setTurns((prev) => [...prev, oracleTurn]);
      setIsProcessing(false);
      setNpuLoad(12);
      setTempC(39.1);
      toast.success("Turn executed offline & cryptographically sealed!");
    }, 1200);
  };

  const handleCopyReceipt = () => {
    const receiptData = {
      appliance: "Aetherion APO-01 Sovereign",
      stateRootHash: stateRoot,
      micCutoffPhysical: micCutoff,
      rfAirgapPhysical: rfCutoff,
      qrngEntropySample: qrngEntropy,
      turnCount: turns.length,
      turns: turns,
      verifiedTimestamp: new Date().toISOString(),
    };
    navigator.clipboard.writeText(JSON.stringify(receiptData, null, 2));
    toast.success("Cryptographic Merkle receipt copied to clipboard!");
  };

  const handleDownloadReceipt = () => {
    const receiptText = `=== AETHERION APO-01 MERKLE AUDIT CERTIFICATE ===\nAppliance Serial: APO-01-SN8849-TITANIUM\nState Root: ${stateRoot}\nPhysical Mic Cutoff: ${micCutoff ? "SEVERED (0V SAFE)" : "ENABLED"}\nFaraday RF Cutoff: ${rfCutoff ? "AIR-GAPPED (-85dB)" : "ACTIVE"}\nTimestamp: ${new Date().toISOString()}\nTotal Verified Turns: ${turns.length}\n\n` +
      turns.map((t) => `[Turn ${t.turnIndex} | ${t.role.toUpperCase()}]\nHash: ${t.sha256Hash}\nContent: ${t.content}\n`).join("\n---\n");

    const blob = new Blob([receiptText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Aetherion-Audit-Receipt-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded audit certificate!");
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Top Banner / Device Identification */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl border border-cyan-400/40 bg-cyan-950/60 flex items-center justify-center text-cyan-300 shadow-[0_0_15px_rgba(62,207,207,0.3)]">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold font-mono tracking-wider text-slate-100">
                AETHERION APO-01
              </h2>
              <Badge variant="outline" className="border-amber-400/50 text-amber-300 bg-amber-950/40 font-mono text-[11px]">
                TITANIUM CLASS
              </Badge>
              {quantumMode && (
                <Badge className="bg-violet-600 text-white font-mono text-[11px] animate-pulse">
                  QUANTUM ACTIVE
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Sovereign Air-Gapped Deliberation Appliance · Physical Hardware Gating Engine
            </p>
          </div>
        </div>

        {/* Global Appliance State Badges */}
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <div className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 ${
            micCutoff
              ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
              : "border-rose-500/40 bg-rose-950/40 text-rose-300"
          }`}>
            {micCutoff ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            <span>{micCutoff ? "MIC: 0V CUTOFF" : "MIC: ACTIVE"}</span>
          </div>

          <div className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 ${
            rfCutoff
              ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
              : "border-amber-500/40 bg-amber-950/40 text-amber-300"
          }`}>
            {rfCutoff ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            <span>{rfCutoff ? "AIR-GAP: FARADAY" : "RF: BROADCAST"}</span>
          </div>

          <div className="px-3 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/30 text-cyan-300 flex items-center gap-2">
            <Zap className="h-3.5 w-3.5" />
            <span>NPU: {npuLoad}%</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Physical Hardware Controls & Telemetry */}
        <div className="lg:col-span-5 space-y-6">
          {/* Physical Mechanical Switches */}
          <Card className="border-slate-800 bg-slate-950/80 shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-mono tracking-wider flex items-center gap-2 text-slate-200">
                <Radio className="h-4 w-4 text-amber-400" />
                MECHANICAL KILL-SWITCH RAILS
              </CardTitle>
              <CardDescription className="text-xs text-slate-400">
                Physical gold-contact mechanical switches severing hardware VCC power gates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      AUDIO &amp; OPTICAL POWER GATE
                    </span>
                    <Badge variant="secondary" className="text-[10px] font-mono">
                      TI CSD25402
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {micCutoff
                      ? "Hardware switch OPEN: 0V rail cut to mic & sensors."
                      : "Hardware switch CLOSED: Mic circuit powered."}
                  </p>
                </div>
                <Switch
                  checked={micCutoff}
                  onCheckedChange={(val) => {
                    setMicCutoff(val);
                    toast(val ? "Microphone power severed (0V)." : "Microphone powered on.");
                  }}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      FARADAY RF AIR-GAP SHIELD
                    </span>
                    <Badge variant="secondary" className="text-[10px] font-mono">
                      -85 dB CAGE
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {rfCutoff
                      ? "Wi-Fi & Bluetooth baseband unpowered & Faraday grounded."
                      : "Wireless radios enabled for signed model transfer."}
                  </p>
                </div>
                <Switch
                  checked={rfCutoff}
                  onCheckedChange={(val) => {
                    setRfCutoff(val);
                    toast(val ? "Air-gap active. All radios unpowered." : "Radios powered.");
                  }}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-900/60">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      TAMPER REACTIVE MESH
                    </span>
                    <Badge variant="secondary" className="text-[10px] font-mono">
                      &lt;10ns WIPE
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {tamperMeshIntact
                      ? "Conductive serpentine mesh intact. Zeroization armed."
                      : "TRIPPED: Master encryption key destroyed!"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={tamperMeshIntact ? "outline" : "destructive"}
                  className="font-mono text-xs h-8"
                  onClick={() => {
                    setTamperMeshIntact(!tamperMeshIntact);
                    if (tamperMeshIntact) {
                      toast.error("ENCLOSURE BREACH DETECTED: Master key erased in 8.4ns!");
                    } else {
                      toast.success("Security supervisor re-provisioned master key.");
                    }
                  }}
                >
                  {tamperMeshIntact ? "Trip Test" : "Reset Mesh"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Hardware Telemetry Card */}
          <Card className="border-slate-800 bg-slate-950/80 shadow-lg font-mono text-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-mono tracking-wider flex items-center justify-between text-slate-200">
                <span className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-cyan-400" />
                  ENCLAVE TELEMETRY
                </span>
                <span className="text-[11px] text-cyan-400/80">32 TOPS NPU</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">CHASSIS CORE:</span>
                <span className="text-slate-200">GRADE 5 TITANIUM (Ti-6Al-4V)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">CORE TEMPERATURE:</span>
                <span className="text-amber-300">{tempC} °C (Vapor Chamber Cool)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">BATTERY RESERVE:</span>
                <span className="text-emerald-400">{batteryPct}% (6,200 mAh Si-C)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">MEMORY SUBSYSTEM:</span>
                <span className="text-slate-200">32 GB LPDDR5x (68.2 GB/s)</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">QRNG ENTROPY:</span>
                <span className="text-cyan-300 font-bold">{qrngEntropy}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Sovereign Offline Deliberator Screen */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          <Card className="border-slate-800 bg-slate-950 flex-1 flex flex-col shadow-2xl">
            <CardHeader className="py-3 px-4 border-b border-slate-800 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <span className="font-mono text-xs font-bold text-slate-200">
                  SOVEREIGN DELIBERATION RUNTIME
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs font-mono text-slate-400 hover:text-slate-200"
                  onClick={handleCopyReceipt}
                >
                  <Copy className="h-3.5 w-3.5 mr-1" /> Copy Receipt
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs font-mono text-cyan-400 hover:text-cyan-300"
                  onClick={handleDownloadReceipt}
                >
                  <Download className="h-3.5 w-3.5 mr-1" /> Download
                </Button>
              </div>
            </CardHeader>

            {/* Conversation / Audit Log View */}
            <div className="p-4 flex-1 overflow-y-auto max-h-[440px] space-y-3 font-mono text-xs">
              {turns.map((turn) => (
                <div
                  key={turn.turnIndex}
                  className={`p-3 rounded-xl border ${
                    turn.role === "user"
                      ? "border-cyan-500/30 bg-cyan-950/20 text-cyan-100 ml-6"
                      : "border-slate-800 bg-slate-900/60 text-slate-200 mr-6"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 border-b border-slate-800/60 pb-1">
                    <span className="font-bold text-cyan-400">
                      {turn.role === "user" ? "EXECUTIVE DELIBERATOR" : "APO-01 SOVEREIGN NPU"}
                    </span>
                    <span>TURN #{turn.turnIndex}</span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{turn.content}</p>
                  <div className="mt-2 pt-1 border-t border-slate-800/40 flex items-center justify-between text-[9px] text-slate-500 font-mono">
                    <span>HASH: {turn.sha256Hash.slice(0, 16)}...</span>
                    <span>{new Date(turn.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* State Root Merkle Footer */}
            <div className="p-3 bg-slate-900/80 border-t border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
              <div className="flex items-center gap-1.5 truncate max-w-md">
                <FileCheck2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="text-slate-500">STATE ROOT:</span>
                <span className="text-emerald-300 truncate">{stateRoot}</span>
              </div>
              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-300 bg-emerald-950/30">
                MERKLE PROVEN
              </Badge>
            </div>

            {/* Offline Prompt Input Bar */}
            <div className="p-4 border-t border-slate-800 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ask confidential M&A valuation, antitrust risk, or board resolution..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSimulateInference()}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
                  disabled={isProcessing}
                />
                <Button
                  onClick={() => handleSimulateInference()}
                  disabled={isProcessing || !prompt.trim()}
                  className="bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs px-5 rounded-xl"
                >
                  {isProcessing ? "Running NPU..." : "Execute"}
                </Button>
              </div>

              {/* Fast Example Prompts for Executives */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-slate-500 font-mono">M&amp;A Scenarios:</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[10px] font-mono py-0 px-2 rounded-lg border-slate-800 text-slate-300 hover:bg-slate-800"
                  onClick={() => handleSimulateInference("Analyze $740M M&A antitrust Hart-Scott-Rodino risk and reverse breakup fees.")}
                >
                  $740M M&amp;A Antitrust
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[10px] font-mono py-0 px-2 rounded-lg border-slate-800 text-slate-300 hover:bg-slate-800"
                  onClick={() => handleSimulateInference("Draft Delaware § 141(a) board fiduciary defense resolution.")}
                >
                  Board Fiduciary Defense
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[10px] font-mono py-0 px-2 rounded-lg border-slate-800 text-slate-300 hover:bg-slate-800"
                  onClick={() => handleSimulateInference("Verify sovereign air-gap isolation and dump local cryptographic proof.")}
                >
                  Audit Air-Gap
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
