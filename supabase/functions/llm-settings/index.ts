// User-scoped Bring-Your-Own-LLM settings.
//   GET                 → returns sanitized current settings (no api key)
//   POST { test: true } → pings the supplied endpoint with 1 token, returns latency
//   POST                → saves settings (encrypts api key) and re-pings
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { chat, encryptSecret, isAllowedBaseUrl, type LlmConfig } from "../_shared/llm.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth) return json({ error: "unauthorized" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized" }, 401);

    if (req.method === "GET") {
      const { data } = await userClient.from("profiles")
        .select("llm_provider, llm_base_url, llm_model, llm_last_ok_at, llm_last_error, llm_api_key_encrypted")
        .eq("user_id", user.id).maybeSingle();
      return json({
        provider: data?.llm_provider ?? "lovable",
        baseUrl: data?.llm_base_url ?? "",
        model: data?.llm_model ?? "",
        hasApiKey: !!data?.llm_api_key_encrypted,
        lastOkAt: data?.llm_last_ok_at ?? null,
        lastError: data?.llm_last_error ?? null,
      });
    }

    if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

    const body = await req.json().catch(() => ({}));
    const provider = body.provider === "custom" ? "custom" : "lovable";
    const baseUrl = String(body.baseUrl ?? "").trim().replace(/\/$/, "");
    const model = String(body.model ?? "").trim();
    const apiKey = typeof body.apiKey === "string" ? body.apiKey : "";
    const testOnly = body.test === true;

    // ---- Switching back to lovable: clear custom fields ----
    if (provider === "lovable" && !testOnly) {
      const { error } = await userClient.from("profiles").update({
        llm_provider: "lovable",
        llm_base_url: null,
        llm_model: null,
        llm_api_key_encrypted: null,
        llm_last_error: null,
        llm_last_ok_at: null,
      }).eq("user_id", user.id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, provider: "lovable" });
    }

    // ---- Custom path: validate ----
    if (!isAllowedBaseUrl(baseUrl)) {
      return json({ error: "baseUrl must be https:// (or http:// for localhost/*.ts.net/*.local)" }, 400);
    }
    if (!model) return json({ error: "model required" }, 400);

    // Determine api key to test with: new value if supplied, else decrypt stored
    let testKey = apiKey;
    if (!testKey) {
      const { data } = await userClient.from("profiles")
        .select("llm_api_key_encrypted").eq("user_id", user.id).maybeSingle();
      if (data?.llm_api_key_encrypted) {
        const { decryptSecret } = await import("../_shared/llm.ts");
        testKey = await decryptSecret(data.llm_api_key_encrypted).catch(() => "");
      }
    }

    const cfg: LlmConfig = { provider: "custom", baseUrl, model, apiKey: testKey };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const started = Date.now();
    let pingErr: string | null = null;
    try {
      await chat(cfg, {
        messages: [{ role: "user", content: "ping" }],
        maxTokens: 4,
        signal: ctrl.signal,
      });
    } catch (e) {
      pingErr = e instanceof Error ? e.message : String(e);
    } finally {
      clearTimeout(timer);
    }
    const latencyMs = Date.now() - started;

    if (testOnly) {
      return json({ ok: !pingErr, latencyMs, error: pingErr });
    }

    if (pingErr) {
      // Save error but do not save key/url if first save fails
      await userClient.from("profiles").update({
        llm_last_error: pingErr.slice(0, 500),
      }).eq("user_id", user.id);
      return json({ ok: false, error: pingErr, latencyMs }, 400);
    }

    const patch: Record<string, unknown> = {
      llm_provider: "custom",
      llm_base_url: baseUrl,
      llm_model: model,
      llm_last_ok_at: new Date().toISOString(),
      llm_last_error: null,
    };
    if (apiKey) patch.llm_api_key_encrypted = await encryptSecret(apiKey);

    const { error } = await userClient.from("profiles").update(patch).eq("user_id", user.id);
    if (error) return json({ error: error.message }, 400);

    return json({ ok: true, provider: "custom", model, latencyMs });
  } catch (e) {
    console.error("llm-settings error:", e);
    return json({ error: "internal error" }, 500);
  }
});
