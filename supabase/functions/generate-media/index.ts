// Aetherion — generate dream image or oracle video via Replicate (through Lovable connector gateway).
// Free tier: 3 generations / month (image + video combined). Pro subscribers: unlimited.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FREE_MONTHLY_QUOTA = 3;
const GW = "https://connector-gateway.lovable.dev/replicate/v1";

const IMAGE_MODEL = "black-forest-labs/flux-schnell";
// wan-2.2 text-to-video — fast (~1 min), good cinematic output
const VIDEO_MODEL = "minimax/video-01";

interface Body {
  dream_id?: string;
  kind?: "image" | "video";
}

async function replicate(path: string, init: RequestInit = {}) {
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  const repKey = Deno.env.get("LOVABLE_CONNECTOR_REPLICATE_API_KEY") ?? Deno.env.get("REPLICATE_API_KEY");
  if (!lovableKey || !repKey) throw new Error("Replicate connector not configured");
  const r = await fetch(`${GW}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      "Authorization": `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": repKey,
    },
  });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(`Replicate ${r.status}: ${t.slice(0, 300)}`);
  }
  return r.json();
}

async function createAndPoll(model: string, input: Record<string, unknown>): Promise<string> {
  const pred = await replicate(`/models/${model}/predictions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });
  const id = pred.id;
  if (!id) throw new Error("no prediction id");
  // poll up to ~15 min: video can take a while
  for (let i = 0; i < 180; i++) {
    await new Promise((res) => setTimeout(res, i < 5 ? 3000 : 8000));
    const r = await replicate(`/predictions/${id}`);
    if (r.status === "succeeded") {
      const out = r.output;
      const url = Array.isArray(out) ? out[0] : out;
      if (typeof url !== "string") throw new Error("unexpected output shape");
      return url;
    }
    if (r.status === "failed" || r.status === "canceled") {
      throw new Error(`prediction ${r.status}: ${r.error ?? "unknown"}`);
    }
  }
  throw new Error("prediction timeout");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: u, error: uErr } = await userClient.auth.getUser();
    if (uErr || !u?.user) {
      return new Response(JSON.stringify({ error: "unauthenticated" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userId = u.user.id;

    const body: Body = await req.json().catch(() => ({}));
    const kind = body.kind === "video" ? "video" : "image";
    const dreamId = String(body.dream_id ?? "").trim();
    if (!dreamId) {
      return new Response(JSON.stringify({ error: "dream_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Load dream (must belong to user)
    const { data: dream, error: dErr } = await admin.from("dreams").select("*").eq("id", dreamId).eq("user_id", userId).maybeSingle();
    if (dErr || !dream) {
      return new Response(JSON.stringify({ error: "dream not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Quota: pro subscribers unlimited, else 3/month
    const { data: sub } = await admin.from("subscribers").select("subscribed").eq("user_id", userId).maybeSingle();
    const isPro = !!sub?.subscribed;
    if (!isPro) {
      const { data: used } = await admin.rpc("media_quota_used_this_month", { _user_id: userId });
      const usedCount = Number(used ?? 0);
      if (usedCount >= FREE_MONTHLY_QUOTA) {
        return new Response(JSON.stringify({
          error: "QUOTA_EXCEEDED",
          used: usedCount,
          limit: FREE_MONTHLY_QUOTA,
        }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    // Build prompt from dream
    const symbols = (dream.symbols ?? []).slice(0, 6).join(", ");
    const corePrompt = `${dream.title ?? "vision"}: ${dream.body.slice(0, 400)}. Symbols: ${symbols}. Mythic, cinematic, esoteric, painterly, golden hour, occult symbolism, high detail.`;

    let outputUrl: string;
    if (kind === "image") {
      outputUrl = await createAndPoll(IMAGE_MODEL, {
        prompt: corePrompt,
        aspect_ratio: "3:4",
        output_format: "jpg",
        output_quality: 90,
        num_outputs: 1,
      });
    } else {
      outputUrl = await createAndPoll(VIDEO_MODEL, {
        prompt: corePrompt.slice(0, 1000),
      });
    }

    // Download & re-upload to public storage so URL doesn't expire
    const mediaResp = await fetch(outputUrl);
    if (!mediaResp.ok) throw new Error(`fetch output ${mediaResp.status}`);
    const bytes = new Uint8Array(await mediaResp.arrayBuffer());
    const ext = kind === "image" ? "jpg" : "mp4";
    const contentType = kind === "image" ? "image/jpeg" : "video/mp4";
    const path = `${userId}/${dreamId}-${kind}-${Date.now()}.${ext}`;
    const { error: upErr } = await admin.storage.from("dream-media").upload(path, bytes, {
      contentType,
      upsert: true,
    });
    if (upErr) throw new Error(`storage: ${upErr.message}`);
    const { data: pub } = admin.storage.from("dream-media").getPublicUrl(path);
    const publicUrl = pub.publicUrl;

    // Update dream + log generation
    const col = kind === "image" ? "image_url" : "video_url";
    await admin.from("dreams").update({ [col]: publicUrl }).eq("id", dreamId);
    await admin.from("media_generations").insert({
      user_id: userId,
      dream_id: dreamId,
      kind,
      storage_path: path,
    });

    // recompute remaining for client UX
    let remaining: number | null = null;
    if (!isPro) {
      const { data: used2 } = await admin.rpc("media_quota_used_this_month", { _user_id: userId });
      remaining = Math.max(0, FREE_MONTHLY_QUOTA - Number(used2 ?? 0));
    }

    return new Response(JSON.stringify({
      ok: true,
      url: publicUrl,
      kind,
      pro: isPro,
      remaining,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("generate-media error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
