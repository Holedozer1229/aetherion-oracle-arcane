import React from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Sparkles, Zap } from "lucide-react";
import { TIERS, type TierId } from "@/lib/tiers";

interface SubscriptionPaywallModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SubscriptionPaywallModal: React.FC<SubscriptionPaywallModalProps> = ({ open, onOpenChange }) => {
  const navigate = useNavigate();
  const availableTiers = [TIERS.seeker, TIERS.acolyte];

  const choosePlan = (tier: TierId) => {
    onOpenChange(false);
    if (tier !== "seeker") navigate("/?open=founder");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-[#090e1a] border border-cyan-500/40 text-slate-100 p-6 max-h-[90vh] overflow-y-auto shadow-2xl shadow-cyan-950/80">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="h-6 w-6 text-amber-400" />
              <DialogTitle className="text-xl font-bold tracking-tight text-slate-100">
                Plans & Membership
              </DialogTitle>
            </div>
            <Badge variant="outline" className="text-xs uppercase font-mono tracking-wider border-cyan-500/50 text-cyan-300">
              Account plans
            </Badge>
          </div>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            Compare the available plans. Paid access continues through the supported checkout and is enabled only after payment is confirmed.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3">
          {availableTiers.map((tier) => {
            const Icon = tier.id === "seeker" ? Sparkles : tier.id === "acolyte" ? Zap : Crown;
            return (
              <div key={tier.id} className="p-4 rounded-xl border border-slate-800 bg-[#0d1322] flex flex-col">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Icon className="h-5 w-5 text-cyan-300" />
                    <span className="text-[10px] font-mono uppercase tracking-wider font-semibold opacity-80">
                      {tier.badge}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-200">{tier.name}</h3>
                  <div className="font-mono font-bold text-xs mt-1 text-slate-100">{tier.price}</div>
                  <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
                    {tier.monthlyLimit.toLocaleString()} responses / month
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-1.5 text-[11px]">
                  {tier.features.map((feature) => (
                    <div key={feature} className="flex items-start gap-1.5">
                      <Check className="h-3 w-3 text-cyan-400 shrink-0 mt-0.5" />
                      <span className="leading-tight text-slate-300">{feature}</span>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  onClick={() => choosePlan(tier.id)}
                  variant={tier.id === "seeker" ? "outline" : "default"}
                  className="mt-4 w-full text-xs"
                >
                  {tier.id === "seeker" ? "Continue free" : `View ${tier.name} checkout`}
                </Button>
              </div>
            );
          })}
        </div>

        <p className="text-[10px] text-center text-muted-foreground">
          This dialog does not accept payment or unlock tiers locally. Checkout and subscription management are handled by your account.
        </p>
      </DialogContent>
    </Dialog>
  );
};
