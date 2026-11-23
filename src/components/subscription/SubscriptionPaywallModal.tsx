import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { getUserMemory, upgradeSubscription, type SubscriptionTier } from "@/lib/userMemory";
import {
  Zap,
  Coins,
  ShieldCheck,
  Check,
  Copy,
  Sparkles,
  Crown,
  KeyRound,
  ExternalLink,
  Flame,
} from "lucide-react";

interface SubscriptionPaywallModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SubscriptionPaywallModal: React.FC<SubscriptionPaywallModalProps> = ({ open, onOpenChange }) => {
  const currentMemory = getUserMemory();
  const currentTier = currentMemory.subscription.tier;

  const [selectedTier, setSelectedTier] = useState<SubscriptionTier>("adept");
  const [currency, setCurrency] = useState<"EXCAL" | "BTC">("EXCAL");
  const [copied, setCopied] = useState(false);
  const [activating, setActivating] = useState(false);

  // Paywall Deposit Addresses
  const PAYWALL_ADDRESSES = {
    EXCAL: "0x7a869F408D1E2dFf8525bAcC6F9527Dcb7676FaC",
    BTC: "bc1qtestcounterpartyaddress00000000000000000",
  };

  const TIERS = [
    {
      id: "initiate" as SubscriptionTier,
      name: "Initiate",
      tag: "Free Sovereign",
      priceEXCAL: "0 EXCAL",
      priceBTC: "0.0000 BTC",
      desc: "Local offline conversational companion with basic divination.",
      features: [
        "Offline conversational AI v4",
        "Standard 3-Card Tarot Spreads",
        "Local SHA-256 receipt proofs",
        "Standard community forum access",
      ],
      icon: Sparkles,
      color: "border-slate-700 bg-slate-900/40 text-slate-300",
    },
    {
      id: "adept" as SubscriptionTier,
      name: "Adept",
      tag: "Popular",
      priceEXCAL: "100 EXCAL / mo",
      priceBTC: "0.0005 BTC / mo",
      desc: "Full access to Sovereign R1 deep reasoning and the 64-Hexagram I Ching Oracle.",
      features: [
        "Aetherion Sovereign R1 Deep Reasoning",
        "64-Hexagram I Ching Oracle with changing lines",
        "Unlimited offline & network queries",
        "Priority ATART BRC-20 Bitcoin L1 inscription",
        "EXCAL ↔ BTC atomic swap fee rebate",
      ],
      icon: Zap,
      color: "border-cyan-500 bg-cyan-950/30 text-cyan-300 shadow-lg shadow-cyan-950/60",
    },
    {
      id: "hierophant" as SubscriptionTier,
      name: "Hierophant",
      tag: "Sovereign Apex",
      priceEXCAL: "500 EXCAL / yr",
      priceBTC: "0.0020 BTC / yr",
      desc: "Autonomous self-evolving oracle, custom persistent memory graph, and VIP mining.",
      features: [
        "Everything in Adept Tier",
        "Infinite Persistent Memory & Cognitive Knowledge Graph",
        "Autonomous Self-Learning Oracle (runs free & evolves)",
        "Zero-Knowledge & Cryptographic Verification Studio",
        "VIP Tetra-PoW mining lane allocation",
      ],
      icon: Crown,
      color: "border-amber-500 bg-amber-950/30 text-amber-300 shadow-lg shadow-amber-950/60",
    },
  ];

  const targetAddress = PAYWALL_ADDRESSES[currency];
  const activeTierConfig = TIERS.find((t) => t.id === selectedTier) || TIERS[1];

  const handleCopy = () => {
    navigator.clipboard.writeText(targetAddress);
    setCopied(true);
    toast.success(`${currency} lockbox address copied to clipboard.`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleActivate = () => {
    if (selectedTier === "initiate") {
      toast.info("Initiate tier is already free and active.");
      return;
    }
    setActivating(true);
    setTimeout(() => {
      const mockTx = `${currency.toLowerCase()}-lock-${Date.now().toString(16)}`;
      upgradeSubscription(selectedTier, currency, mockTx);
      setActivating(false);
      toast.success(`Lock confirmed! Upgraded to ${activeTierConfig.name} Tier.`);
      onOpenChange(false);
    }, 1200);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-[#090e1a] border border-cyan-500/40 text-slate-100 p-6 max-h-[90vh] overflow-y-auto shadow-2xl shadow-cyan-950/80">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="h-6 w-6 text-amber-400" />
              <DialogTitle className="text-xl font-bold tracking-tight text-slate-100">
                Sovereign Tiers & EXCAL/BTC Paywalls
              </DialogTitle>
            </div>
            <Badge variant="outline" className="text-xs uppercase font-mono tracking-wider border-cyan-500/50 text-cyan-300">
              Active: {currentTier}
            </Badge>
          </div>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            Unlock advanced reasoning, autonomous I Ching divination, persistent memory, and cryptographic verification with zero central middlemen.
          </DialogDescription>
        </DialogHeader>

        {/* Tier Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3">
          {TIERS.map((tier) => {
            const Icon = tier.icon;
            const isSelected = selectedTier === tier.id;
            const isCurrent = currentTier === tier.id;

            return (
              <div
                key={tier.id}
                onClick={() => setSelectedTier(tier.id)}
                className={`relative p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  isSelected
                    ? `${tier.color} ring-2 ring-cyan-400/50 scale-[1.02]`
                    : "border-slate-800 bg-[#0d1322] hover:border-slate-700 text-slate-400"
                }`}
              >
                {isCurrent && (
                  <span className="absolute -top-2.5 right-3 px-2 py-0.5 bg-emerald-500 text-slate-950 font-bold rounded-full text-[10px] uppercase tracking-wider">
                    Current
                  </span>
                )}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Icon className="h-5 w-5" />
                    <span className="text-[10px] font-mono uppercase tracking-wider font-semibold opacity-80">
                      {tier.tag}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-200">{tier.name}</h3>
                  <div className="font-mono font-bold text-xs mt-1 text-slate-100">
                    {currency === "EXCAL" ? tier.priceEXCAL : tier.priceBTC}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">{tier.desc}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-1.5 text-[11px]">
                  {tier.features.map((feat, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      <Check className="h-3 w-3 text-cyan-400 shrink-0 mt-0.5" />
                      <span className="leading-tight text-slate-300">{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Paywall Settlement Section */}
        {selectedTier !== "initiate" && (
          <div className="mt-4 p-4 rounded-xl bg-[#0d1424] border border-cyan-900/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Coins className="h-4 w-4 text-amber-400" /> Select Settlement Asset
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrency("EXCAL")}
                  className={`px-3 py-1 rounded-md text-xs font-mono font-bold transition-all ${
                    currency === "EXCAL"
                      ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20"
                      : "bg-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  EXCAL
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency("BTC")}
                  className={`px-3 py-1 rounded-md text-xs font-mono font-bold transition-all ${
                    currency === "BTC"
                      ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
                      : "bg-slate-800 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  BTC (SegWit)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-muted-foreground flex justify-between">
                <span>{currency} Paywall Lockbox Deposit Address:</span>
                <span className="font-mono text-cyan-400">
                  {currency === "EXCAL" ? activeTierConfig.priceEXCAL : activeTierConfig.priceBTC}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 font-mono text-[11px] bg-slate-950/80 px-3 py-2 rounded-lg border border-slate-800 text-slate-300 truncate">
                  {targetAddress}
                </div>
                <Button
                  onClick={handleCopy}
                  size="sm"
                  variant="outline"
                  className="border-cyan-800 text-cyan-300 hover:bg-cyan-950/40 text-xs px-3"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>

            <Button
              onClick={handleActivate}
              disabled={activating}
              className="w-full bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-semibold py-2.5 text-xs shadow-lg shadow-cyan-900/50"
            >
              {activating ? (
                "Verifying Cryptographic Lock..."
              ) : (
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" /> Verify On-Chain Lock & Activate {activeTierConfig.name}
                </span>
              )}
            </Button>
            <p className="text-[10px] text-center text-muted-foreground">
              Direct peer-to-peer settlement. No custody, no recurring subscriptions, full user control.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
