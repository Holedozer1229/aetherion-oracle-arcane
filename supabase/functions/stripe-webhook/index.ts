// stripe-webhook — receives Stripe events and applies tier upgrades.
//
// Handles:
//   • checkout.session.completed         → initial activation (subscription mode)
//   • customer.subscription.created      → ensure tier set
//   • customer.subscription.updated      → renewal / plan change → extend period_end
//   • customer.subscription.deleted      → mark unsubscribed at period_end
//   • invoice.payment_succeeded          → also extends on renewal
//
// Calls public.apply_tier_payment(_user_id, _email, _tier, _period_end) which
// upserts the subscribers row and extends subscription_end to GREATEST(old, new).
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

async function resolveUserAndTier(
  metadata: Record<string, string> | undefined,
  customerId: string | null,
): Promise<{ userId: string; tier: Tier; email: string } | null> {
  let userId = metadata?.supabase_user_id;
  let tier = metadata?.tier;
  let email = "";

  // Fallback: look up by stripe customer email.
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
    _user_id: userId,
    _email: email,
    _tier: tier,
    _period_end: periodEnd.toISOString(),
  });
  if (error) throw new Error(`apply_tier_payment: ${error.message}`);
}

async function setStripeCustomer(userId: string, customerId: string, email: string) {
  // Best-effort: store customer id so subsequent checkouts re-use it.
  await admin.from("subscribers").upsert({
    user_id: userId,
    email,
    subscribed: true,
    stripe_customer_id: customerId,
  }, { onConflict: "user_id" });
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
        const resolved = await resolveUserAndTier(meta, s.customer as string | null);
        if (!resolved) { console.error("could not resolve user/tier for", s.id); break; }
        const periodEnd = new Date(subscription.current_period_end * 1000);
        await setStripeCustomer(resolved.userId, s.customer as string, resolved.email || s.customer_email || "");
        await applyUpgrade(resolved.userId, resolved.email || s.customer_email || "", resolved.tier, periodEnd);
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string);
        if (!resolved) { console.error("no user/tier for sub", sub.id); break; }
        const active = sub.status === "active" || sub.status === "trialing";
        if (!active) {
          // Don't extend on past_due / canceled; subscription.deleted handles end.
          break;
        }
        const periodEnd = new Date(sub.current_period_end * 1000);
        await applyUpgrade(resolved.userId, resolved.email, resolved.tier, periodEnd);
        break;
      }

      case "invoice.payment_succeeded": {
        const inv = event.data.object as Stripe.Invoice;
        if (!inv.subscription) break;
        const sub = await stripe.subscriptions.retrieve(inv.subscription as string);
        const resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string);
        if (!resolved) break;
        const periodEnd = new Date(sub.current_period_end * 1000);
        await applyUpgrade(resolved.userId, resolved.email, resolved.tier, periodEnd);
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const resolved = await resolveUserAndTier(sub.metadata as Record<string, string>, sub.customer as string);
        if (!resolved) break;
        // Let the existing period run out; mark not subscribed once it ends.
        const periodEnd = new Date(sub.current_period_end * 1000);
        await admin.from("subscribers").update({
          subscribed: periodEnd > new Date(),
          subscription_end: periodEnd.toISOString(),
        }).eq("user_id", resolved.userId);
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
