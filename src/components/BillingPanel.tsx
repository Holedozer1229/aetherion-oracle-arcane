// BillingPanel — shown inside the Settings drawer. Lists the user's recent
// Stripe invoices/receipts and exposes self-service controls (change tier,
// cancel, resume, open billing portal).
import { useEffect, useState } from "react";
import { Loader2, ExternalLink, Receipt, Settings as SettingsIcon, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TierId } from "@/lib/tiers";
import { TIERS } from "@/lib/tiers";
import { toast } from "sonner";

const MANAGE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-manage`;

interface Invoice {
  id: string;
  stripe_invoice_id: string;
  amount_paid: number;
  amount_due: number;
  currency: string;
  status: string;
  tier: string | null;
  hosted_invoice_url: string | null;
  invoice_pdf: string | null;
  receipt_url: string | null;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
}

interface Props {
  currentTier: TierId;
  isAdmin: boolean;
  pendingTier: TierId | null | undefined;
  pendingEffectiveAt: string | null | undefined;
  cancelAtPeriodEnd: boolean | undefined;
}

const fmtMoney = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);

export const BillingPanel = ({ currentTier, isAdmin, pendingTier, pendingEffectiveAt, cancelAtPeriodEnd }: Props) => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("stripe_invoices" as never)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);
      if (cancelled) return;
      if (!error && data) setInvoices(data as unknown as Invoice[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const callManage = async (body: Record<string, unknown>, key: string) => {
    setBusy(key);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Sign in first.");
      const r = await fetch(MANAGE_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error ?? `HTTP ${r.status}`);
      return j as Record<string, unknown>;
    } finally { setBusy(null); }
  };

  const openPortal = async () => {
    try {
      const j = await callManage({ action: "billing_portal" }, "portal");
      if (j.url) window.location.href = j.url as string;
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not open portal."); }
  };

  const cancel = async () => {
    if (!confirm("Cancel at the end of the current period? You'll keep access until then.")) return;
    try {
      const j = await callManage({ action: "cancel" }, "cancel");
      const eop = typeof j.period_end === "string" ? new Date(j.period_end).toLocaleDateString() : "the period end";
      toast.success(`Cancellation scheduled — access continues until ${eop}.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not cancel."); }
  };

  const resume = async () => {
    try {
      await callManage({ action: "resume" }, "resume");
      toast.success("Cancellation reverted — your subscription continues.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not resume."); }
  };

  if (isAdmin) {
    return (
      <div className="p-4 border border-gold/40 bg-gold/5 rounded-sm">
        <div className="font-display uppercase tracking-widest text-[11px] text-gold">▌ Admin · billing bypassed ▐</div>
        <p className="text-xs text-muted-foreground font-mono mt-1">No invoices, no quotas — your account has unlimited access.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Pending change banner */}
      {pendingTier && pendingEffectiveAt && (
        <div className="p-3 border border-primary/40 bg-primary/10 rounded-sm flex items-center gap-2 text-xs">
          <Calendar className="w-4 h-4 text-primary shrink-0" />
          <span className="font-mono">
            Scheduled change to <span className="text-primary font-display uppercase tracking-widest">{TIERS[pendingTier]?.name ?? pendingTier}</span>
            {" "}on {new Date(pendingEffectiveAt).toLocaleDateString()}.
          </span>
        </div>
      )}
      {cancelAtPeriodEnd && !pendingTier && (
        <div className="p-3 border border-amber-500/40 bg-amber-500/10 rounded-sm flex items-center justify-between gap-2 text-xs">
          <span className="font-mono text-amber-400">Cancellation scheduled at period end.</span>
          <button onClick={resume} disabled={busy === "resume"} className="px-2 py-1 rounded-sm border border-amber-500/60 text-amber-400 font-display uppercase tracking-widest text-[10px] hover:bg-amber-500/20 disabled:opacity-60">
            {busy === "resume" ? <Loader2 className="w-3 h-3 animate-spin" /> : "Keep my plan"}
          </button>
        </div>
      )}

      {/* Manage actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={openPortal}
          disabled={busy === "portal"}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm border border-border bg-secondary/40 hover:bg-secondary text-xs font-display uppercase tracking-widest disabled:opacity-60"
        >
          {busy === "portal" ? <Loader2 className="w-3 h-3 animate-spin" /> : <SettingsIcon className="w-3 h-3" />}
          Manage card
        </button>
        {!cancelAtPeriodEnd && currentTier !== "seeker" && (
          <button
            onClick={cancel}
            disabled={busy === "cancel"}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm border border-destructive/40 hover:bg-destructive/15 text-destructive text-xs font-display uppercase tracking-widest disabled:opacity-60"
          >
            {busy === "cancel" ? <Loader2 className="w-3 h-3 animate-spin" /> : "Cancel plan"}
          </button>
        )}
      </div>

      {/* Invoice history */}
      <div>
        <div className="flex items-center gap-2 text-[11px] font-display uppercase tracking-[0.25em] text-muted-foreground mb-2">
          <Receipt className="w-3.5 h-3.5" /> Recent invoices
        </div>
        {loading ? (
          <div className="text-xs font-mono text-muted-foreground">Loading…</div>
        ) : invoices.length === 0 ? (
          <div className="text-xs font-mono text-muted-foreground italic">No invoices yet.</div>
        ) : (
          <ul className="space-y-1.5">
            {invoices.map((inv) => {
              const ok = inv.status === "paid";
              return (
                <li key={inv.id} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-sm border ${ok ? "border-border bg-card/40" : "border-destructive/40 bg-destructive/5"}`}>
                  <div className="min-w-0">
                    <div className="text-xs font-mono">
                      {fmtMoney(ok ? inv.amount_paid : inv.amount_due, inv.currency)}
                      <span className="ml-2 text-[10px] uppercase tracking-widest font-display text-muted-foreground">
                        {inv.tier ? TIERS[inv.tier as TierId]?.name ?? inv.tier : "—"} · {inv.status}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-muted-foreground/80">
                      {new Date(inv.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {inv.invoice_pdf && (
                      <a href={inv.invoice_pdf} target="_blank" rel="noreferrer" className="p-1.5 rounded-sm border border-border hover:text-primary text-[10px]" title="Download PDF">
                        PDF
                      </a>
                    )}
                    {inv.hosted_invoice_url && (
                      <a href={inv.hosted_invoice_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-sm border border-border hover:text-primary" title="View invoice">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
