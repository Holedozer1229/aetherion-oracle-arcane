// stripe-webhook — receives Stripe events and applies tier upgrades, records
// invoices/receipts, handles renewals, mid-cycle changes, scheduled
// downgrades, and payment failures.
//
// Handles:
//   • checkout.session.completed         → initial activation (subscription mode)
//   • customer.subscription.created      → ensure tier set
//   • customer.subscription.updated      → renewal / plan change → extend, set scheduled_change
//   • customer.subscription.deleted      → end at period_end
//   • invoice.payment_succeeded          → record receipt + extend
//   • invoice.payment_failed             → mark past_due / requires_action + record failure
//
// IMPORTANT: This function MUST run with verify_jwt=false because Stripe does
// not send Supabase JWTs.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import Stripe from "https://esm.sh/stripe@14.21.0?target=denonext";

const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const stripe = new Stripe(STRIPE_KEY, { apiVersion: "2024-06-20" });
const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

type Tier = "acolyte" | "oracle_pro";

function isTier(v: unknown): v is Tier {
  return v === "acolyte" || v === "oracle_pro";
}

// Map Stripe price → tier. Mirrors PRICES in stripe-checkout/index.ts.
function tierFromAmount(amount: number | null | undefined, interval: string | undefined): Tier | null {
  if (!amount) return null;
  if (interval === "year") {
    if (amount === 9990) return "acolyte";
    if (amount === 49990) return "oracle_pro";
  } else {
    if (amount === 999) return "acolyte";
    if (amount === 4999) return "oracle_pro";
  }
  return null;
}

async function resolveUserAndTier(
  metadata: Record<string, string> | undefined,
  customerId: string | null,
  fallbackPriceTier?: Tier | null,
): Promise<{ userId: string; tier: Tier; email: string } | null> {
  let userId = metadata?.supabase_user_id;
  let tier: string | undefined = metadata?.tier;
  let email = "";

  if (!userId && customerId) {
    try {
      const cust = await stripe.customers.retrieve(customerId);
      if (!("deleted" in cust) || !cust.deleted) {
        const c = cust as Stripe.Customer;
        email = c.email ?? "";
        userId = (c.metadata?.supabase_user_id as string) ?? userId;
        if (!userId && email) {
          const { data } = await admin
            .from("subscribers").select("user_id, email")
            .eq("email", email).maybeSingle();
          userId = (data as { user_id?: string } | null)?.user_id;
        }
      }
    } catch (e) { console.warn("customer lookup failed:", e); }
  }

  if (!tier && fallbackPriceTier) tier = fallbackPriceTier;

  if (!userId || !isTier(tier)) return null;
  if (!email && customerId) {
    try {
      const cust = await stripe.customers.retrieve(customerId);
      if (!("deleted" in cust) || !cust.deleted) email = (cust as Stripe.Customer).email ?? "";
    } catch { /* ignore */ }
  }
  return { userId, tier, email };
}

async function applyUpgrade(userId: string, email: string, tier: Tier, periodEnd: Date) {
  const { error } = await admin.rpc("apply_tier_payment", {
    _user_id: userId, _email: email, _tier: tier,
    _period_end: periodEnd.toISOString(),
  });
  if (error) throw new Error(`apply_tier_payment: ${error.message}`);
}

async function setSubscriberMeta(userId: string, patch: Record<string, unknown>) {
  await admin.from("subscribers").update(patch).eq("user_id", userId);
}

async function recordInvoice(userId: string, tier: Tier | null, inv: Stripe.Invoice) {
  await admin.from("stripe_invoices").upsert({
    user_id: userId,
    stripe_invoice_id: inv.id,
    stripe_customer_id: typeof inv.customer === "string" ? inv.customer : inv.customer?.id ?? null,
    stripe_subscription_id: typeof inv.subscription === "string" ? inv.subscription : inv.subscription?.id ?? null,
    amount_paid: inv.amount_paid ?? 0,
    amount_due: inv.amount_due ?? 0,
    currency: (inv.currency ?? "usd").toLowerCase(),
    status: inv.status ?? "unknown",
    tier,
    hosted_invoice_url: inv.hosted_invoice_url ?? null,
    invoice_pdf: inv.invoice_pdf ?? null,
    receipt_url: (inv as unknown as { charge?: { receipt_url?: string } }).charge?.receipt_url ?? null,
    period_start: inv.period_start ? new Date(inv.period_start * 1000).toISOString() : null,
    period_end: inv.period_end ? new Date(inv.period_end * 1000).toISOString() : null,
  }, { onConflict: "stripe_invoice_id" });
}

async function recordAudit(entry: {
  user_id: string; email?: string | null; from_tier?: string | null; to_tier: string;
  change_type: string; effective_at?: string; stripe_event_id?: string | null;
  stripe_subscription_id?: string | null; stripe_customer_id?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    await admin.from("tier_change_audit").insert({
      user_id: entry.user_id,
      email: entry.email ?? null,
      from_tier: entry.from_tier ?? null,
      to_tier: entry.to_tier,
      change_type: entry.change_type,
      effective_at: entry.effective_at ?? new Date().toISOString(),
      source: "stripe",
      stripe_event_id: entry.stripe_event_id ?? null,
      stripe_subscription_id: entry.stripe_subscription_id ?? null,
      stripe_customer_id: entry.stripe_customer_id ?? null,
      metadata: entry.metadata ?? {},
    });
  } catch (e) { console.warn("audit insert failed:", e); }
}

async function getCurrentTier(userId: string): Promise<string | null> {
  const { data } = await admin.from("subscribers").select("subscription_tier").eq("user_id", userId).maybeSingle();
  return (data as { subscription_tier?: string } | null)?.subscription_tier ?? null;
}

async function sendAlert(userId: string, email: string, template: string, data: Record<string, unknown>) {
  try {
    await admin.functions.invoke("send-transactional-email", {
      body: {
        templateName: template,
        recipientEmail: email,
        idempotencyKey: `${template}-${userId}-${data.event_id ?? Date.now()}`,
        templateData: data,
      },
    });
  } catch (e) { console.warn(`email alert ${template} failed:`, e); }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("Missing stripe-signature", { status: 400 });
  if (!WEBHOOK_SECRET) return new Response("Webhook secret not configured", { status: 500 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig, WEBHOOK_SECRET);
  } catch (e) {
    console.error("signature verify failed:", e);
    return new Response(`Bad signature: ${e instanceof Error ? e.message : "unknown"}`, { status: 400 });
  }

  console.log("stripe event:", event.type, event.id);

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode !== "subscription" || !s.subscription) break;
        const subscription = await stripe.subscriptions.retrieve(s.subscription as string);
        const meta = { ...(s.metadata ?? {}), ...(subscription.metadata ?? {}) } as Record<string, string>;
        const item = subscription.items.data[0];
        const fallbackTier = tierFromAmount(item?.price?.unit_amount, item?.price?.recurring?.interval);
        const resolved = await resolveUserAndTier(meta, s.customer as string | null, fallbackTier);
        if (!resolved) { console.error("could not resolve user/tier for", s.id); break; }
        const periodEnd = new Date(subscription.current_period_end * 1000);
        const customerId = s.customer as string;
        await admin.from("subscribers").upsert({
          user_id: resolved.userId,
          email: resolved.email || s.customer_email || "",
          subscribed: true,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscription.id,
          payment_status: "active",
          last_payment_failed_at: null,
          cancel_at_period_end: subscription.cancel_at_period_end ?? false,
          pending_tier: null,
          pending_tier_effective_at: null,
        }, { onConflict: "user_id" });
        await applyUpgrade(resolved.userId, resolved.email || s.customer_email || "", resolved.tier, periodEnd);
        await recordAudit({
          user_id: resolved.userId, email: resolved.email, to_tier: resolved.tier,
          change_type: "immediate", stripe_event_id: event.id,
          stripe_subscription_id: subscription.id, stripe_customer_id: customerId,
          metadata: { reason: "checkout.session.completed", period_end: periodEnd.toISOString() },
        });
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const item = sub.items.data[0];
        const fallbackTier = tierFromAmount(item?.price?.unit_amount, item?.price?.recurring?.interval);
        const resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string, fallbackTier);
        if (!resolved) { console.error("no user/tier for sub", sub.id); break; }

        // Detect a scheduled (future-dated) change via subscription_schedule.
        let pendingTier: string | null = null;
        let pendingEff: string | null = null;
        if (sub.schedule) {
          try {
            const schedId = typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id;
            const sched = await stripe.subscriptionSchedules.retrieve(schedId);
            const next = sched.phases.find((p) => p.start_date * 1000 > Date.now());
            if (next) {
              const nextItem = next.items[0];
              const nextAmt = typeof nextItem?.price === "string"
                ? null
                : (nextItem?.price as Stripe.Price | undefined)?.unit_amount ?? null;
              const nextInt = typeof nextItem?.price === "string"
                ? undefined
                : (nextItem?.price as Stripe.Price | undefined)?.recurring?.interval;
              pendingTier = tierFromAmount(nextAmt, nextInt);
              pendingEff = new Date(next.start_date * 1000).toISOString();
            }
          } catch (e) { console.warn("schedule lookup failed", e); }
        }

        const active = sub.status === "active" || sub.status === "trialing";
        const periodEnd = new Date(sub.current_period_end * 1000);

        await setSubscriberMeta(resolved.userId, {
          stripe_subscription_id: sub.id,
          payment_status: sub.status === "past_due" ? "past_due"
                        : sub.status === "unpaid" ? "past_due"
                        : sub.status === "incomplete" ? "requires_action"
                        : sub.status === "canceled" ? "canceled"
                        : "active",
          cancel_at_period_end: sub.cancel_at_period_end ?? false,
          pending_tier: pendingTier,
          pending_tier_effective_at: pendingEff,
        });

        if (active) {
          const prevTier = await getCurrentTier(resolved.userId);
          await applyUpgrade(resolved.userId, resolved.email, resolved.tier, periodEnd);
          if (prevTier !== resolved.tier) {
            await recordAudit({
              user_id: resolved.userId, email: resolved.email,
              from_tier: prevTier, to_tier: resolved.tier,
              change_type: "immediate", stripe_event_id: event.id,
              stripe_subscription_id: sub.id, stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
              metadata: { reason: event.type, period_end: periodEnd.toISOString() },
            });
          }
        }
        if (pendingTier && pendingEff) {
          await recordAudit({
            user_id: resolved.userId, email: resolved.email,
            from_tier: resolved.tier, to_tier: pendingTier,
            change_type: "scheduled", effective_at: pendingEff,
            stripe_event_id: event.id, stripe_subscription_id: sub.id,
            stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
            metadata: { reason: "subscription_schedule" },
          });
        }
        break;
      }

      case "invoice.payment_succeeded": {
        const inv = event.data.object as Stripe.Invoice;
        let resolved: Awaited<ReturnType<typeof resolveUserAndTier>> = null;
        let tierForInvoice: Tier | null = null;
        if (inv.subscription) {
          const sub = await stripe.subscriptions.retrieve(inv.subscription as string);
          const item = sub.items.data[0];
          tierForInvoice = tierFromAmount(item?.price?.unit_amount, item?.price?.recurring?.interval);
          resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string, tierForInvoice);
          if (resolved) {
            const periodEnd = new Date(sub.current_period_end * 1000);
            await applyUpgrade(resolved.userId, resolved.email, resolved.tier, periodEnd);
            await setSubscriberMeta(resolved.userId, {
              payment_status: "active",
              last_payment_failed_at: null,
              latest_invoice_url: inv.invoice_pdf ?? null,
              latest_invoice_hosted_url: inv.hosted_invoice_url ?? null,
            });
          }
        }
        if (resolved) {
          await recordInvoice(resolved.userId, tierForInvoice ?? resolved.tier, inv);
          const isRenewal = (inv.billing_reason ?? "") === "subscription_cycle";
          await recordAudit({
            user_id: resolved.userId, email: resolved.email,
            from_tier: resolved.tier, to_tier: resolved.tier,
            change_type: isRenewal ? "renewal" : "payment_recovered",
            stripe_event_id: event.id,
            stripe_subscription_id: typeof inv.subscription === "string" ? inv.subscription : null,
            stripe_customer_id: typeof inv.customer === "string" ? inv.customer : null,
            metadata: { amount_paid: inv.amount_paid, currency: inv.currency, billing_reason: inv.billing_reason },
          });
          if (resolved.email) {
            await sendAlert(resolved.userId, resolved.email, isRenewal ? "subscription-renewed" : "payment-recovered", {
              event_id: event.id, tier: resolved.tier,
              amount: ((inv.amount_paid ?? 0) / 100).toFixed(2),
              currency: (inv.currency ?? "usd").toUpperCase(),
              hosted_invoice_url: inv.hosted_invoice_url, invoice_pdf: inv.invoice_pdf,
              receipt_url: (inv as unknown as { charge?: { receipt_url?: string } }).charge?.receipt_url ?? null,
              period_end: inv.period_end ? new Date(inv.period_end * 1000).toISOString() : null,
            });
          }
        }
        break;
      }

      case "invoice.payment_failed": {
        const inv = event.data.object as Stripe.Invoice;
        let resolved: Awaited<ReturnType<typeof resolveUserAndTier>> = null;
        let tierForInvoice: Tier | null = null;
        if (inv.subscription) {
          const sub = await stripe.subscriptions.retrieve(inv.subscription as string);
          const item = sub.items.data[0];
          tierForInvoice = tierFromAmount(item?.price?.unit_amount, item?.price?.recurring?.interval);
          resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string, tierForInvoice);
        }
        if (!resolved) {
          resolved = await resolveUserAndTier({}, inv.customer as string | null, tierForInvoice);
        }
        if (resolved) {
          const needsAction = (inv as unknown as { next_payment_attempt: number | null }).next_payment_attempt
            ? "past_due" : "requires_action";
          await setSubscriberMeta(resolved.userId, {
            payment_status: needsAction,
            last_payment_failed_at: new Date().toISOString(),
            latest_invoice_url: inv.invoice_pdf ?? null,
            latest_invoice_hosted_url: inv.hosted_invoice_url ?? null,
          });
          await recordInvoice(resolved.userId, tierForInvoice ?? resolved.tier, inv);
          await recordAudit({
            user_id: resolved.userId, email: resolved.email,
            from_tier: resolved.tier, to_tier: resolved.tier,
            change_type: "payment_failed", stripe_event_id: event.id,
            stripe_subscription_id: typeof inv.subscription === "string" ? inv.subscription : null,
            stripe_customer_id: typeof inv.customer === "string" ? inv.customer : null,
            metadata: { status: needsAction, attempt_count: inv.attempt_count, next_attempt: inv.next_payment_attempt },
          });
          if (resolved.email) {
            await sendAlert(resolved.userId, resolved.email,
              needsAction === "requires_action" ? "payment-requires-action" : "payment-failed", {
              event_id: event.id, tier: resolved.tier,
              amount_due: ((inv.amount_due ?? 0) / 100).toFixed(2),
              currency: (inv.currency ?? "usd").toUpperCase(),
              hosted_invoice_url: inv.hosted_invoice_url, invoice_pdf: inv.invoice_pdf,
              next_attempt: inv.next_payment_attempt ? new Date(inv.next_payment_attempt * 1000).toISOString() : null,
            });
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const item = sub.items.data[0];
        const fallbackTier = tierFromAmount(item?.price?.unit_amount, item?.price?.recurring?.interval);
        const resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string, fallbackTier);
        if (!resolved) break;
        const periodEnd = new Date(sub.current_period_end * 1000);
        await admin.from("subscribers").update({
          subscribed: periodEnd > new Date(),
          subscription_end: periodEnd.toISOString(),
          payment_status: "canceled",
          cancel_at_period_end: false,
          pending_tier: null,
          pending_tier_effective_at: null,
        }).eq("user_id", resolved.userId);
        await recordAudit({
          user_id: resolved.userId, email: resolved.email,
          from_tier: resolved.tier, to_tier: "seeker",
          change_type: "canceled", effective_at: periodEnd.toISOString(),
          stripe_event_id: event.id, stripe_subscription_id: sub.id,
          stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
          metadata: { reason: "subscription.deleted" },
        });
        break;
      }

      default:
        console.log("unhandled event type:", event.type);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("webhook handler error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "unknown" }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }
});
