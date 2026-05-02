// Integration test for public.get_user_tier_state.
//
// Guards the regression where new users (no query_usage row, no subscribers row)
// would see daily_remaining=null/0 instead of 15.
//
// Runs against the live project's REST API using the publishable anon key —
// no DB credentials are needed. We sign up a throwaway user, call the RPC,
// assert the new-user invariants, then sign out.
//
// Required env (loaded from project .env automatically):
//   VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY

import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;

assert(SUPABASE_URL, "VITE_SUPABASE_URL missing");
assert(SUPABASE_ANON_KEY, "VITE_SUPABASE_PUBLISHABLE_KEY missing");

const randomEmail = () =>
  `tier-test-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}@example.com`;

// We call the RPC through the user-state edge function, which is the same
// surface the frontend uses. This also exercises the auth->RPC chain.
async function callTierState(token: string) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/user-state?action=tier`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
    },
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`user-state http ${r.status}: ${text}`);
  return JSON.parse(text);
}

Deno.test("get_user_tier_state: new user has daily_remaining=15 (never null)", async () => {
  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const email = randomEmail();
  const password = `Pw_${crypto.randomUUID()}`;

  const { data: signUp, error: suErr } = await supa.auth.signUp({ email, password });
  if (suErr) throw suErr;

  let token = signUp.session?.access_token;
  if (!token) {
    // Email-confirmation flows require explicit sign-in afterwards.
    const { data: si, error: siErr } = await supa.auth.signInWithPassword({ email, password });
    if (siErr) throw siErr;
    token = si.session?.access_token!;
  }
  assert(token, "no access token after signup");

  const state = await callTierState(token);

  // Core invariant: a brand-new user sees the full daily allowance.
  assertEquals(state.tier, "seeker", "new user must default to seeker");
  assertEquals(state.subscribed, false, "new user must not be subscribed");
  assertEquals(state.daily_limit, 15, "daily_limit must be 15");
  assertEquals(state.daily_usage, 0, "new user has zero usage");
  assertEquals(state.daily_remaining, 15, "daily_remaining must be 15, not 0/null");
  assert(state.daily_remaining !== null, "daily_remaining must NEVER be null");
  assertEquals(state.monthly_usage, 0, "monthly_usage starts at 0");
  assert(state.monthly_limit >= 450, "monthly_limit at least seeker default");

  await supa.auth.signOut();
});

Deno.test("get_user_tier_state: response shape is complete", async () => {
  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = randomEmail();
  const password = `Pw_${crypto.randomUUID()}`;
  const { data: signUp, error } = await supa.auth.signUp({ email, password });
  if (error) throw error;
  let token = signUp.session?.access_token;
  if (!token) {
    const { data: si } = await supa.auth.signInWithPassword({ email, password });
    token = si.session?.access_token!;
  }

  const state = await callTierState(token);
  for (const key of [
    "tier", "subscribed", "monthly_usage", "monthly_limit",
    "daily_usage", "daily_limit", "daily_remaining", "period",
  ]) {
    assert(key in state, `missing field ${key}`);
    assert(state[key] !== null, `field ${key} must not be null`);
  }
  await supa.auth.signOut();
});
