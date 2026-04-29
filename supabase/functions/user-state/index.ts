// User state endpoints for Aetherion.
//   GET  ?action=tier   → { tier, monthly_usage, monthly_limit, daily_usage, daily_limit, daily_remaining, period, subscribed, wallet_address }
//   GET  ?action=usage  → { monthly_usage, monthly_limit, daily_usage, daily_limit, daily_remaining, period, subscribed }
//   POST ?action=wallet body: { wallet_address }  → { wallet_address }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const isEvmAddress = (s: unknown): s is string =>
  typeof s === "string" && /^0x[a-fA-F0-9]{40}$/.test(s);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const auth = req.headers.get("Authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    if (!token) return json(401, { error: "Authentication required." });

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: u, error: uErr } = await userClient.auth.getUser();
    if (uErr || !u.user) return json(401, { error: "Invalid session." });
    const userId = u.user.id;

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const url = new URL(req.url);
    const action = (url.searchParams.get("action") ?? "tier").toLowerCase();

    if (req.method === "GET" && (action === "tier" || action === "usage")) {
      const { data, error } = await admin.rpc("get_user_tier_state", { _user_id: userId });
      if (error) {
        console.error("get_user_tier_state:", error);
        return json(500, { error: "Failed to load state." });
      }
      const state = data as Record<string, unknown>;
      if (action === "usage") {
        return json(200, {
          monthly_usage: state.monthly_usage,
          monthly_limit: state.monthly_limit,
          daily_usage: state.daily_usage,
          daily_limit: state.daily_limit,
          daily_remaining: state.daily_remaining,
          period: state.period,
          subscribed: state.subscribed,
        });
      }
      return json(200, state);
    }

    if (req.method === "POST" && action === "wallet") {
      const body = await req.json().catch(() => ({}));
      const wallet = (body as { wallet_address?: unknown }).wallet_address;
      // Allow null/empty to unset.
      if (wallet !== null && wallet !== "" && !isEvmAddress(wallet)) {
        return json(400, { error: "wallet_address must be a 0x-prefixed 40-hex EVM address." });
      }
      const value = wallet === "" || wallet === null ? null : (wallet as string).toLowerCase();
      const { error } = await admin
        .from("profiles")
        .update({ wallet_address: value, updated_at: new Date().toISOString() })
        .eq("user_id", userId);
      if (error) {
        console.error("wallet update:", error);
        return json(400, { error: error.message });
      }
      return json(200, { wallet_address: value });
    }

    return json(404, { error: `Unknown action '${action}' for ${req.method}.` });
  } catch (e) {
    console.error("user-state error:", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
