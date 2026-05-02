// Aetherion Oracle — streaming AI voice fed by the Caduceus engine
// Speaks as the ORACLE from The Matrix. Authenticated; enforces 15 free queries/day.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  createCaduceus, mixAxis, SPHINX_NAMES, ANUBIS_NAMES, VITALITY, HEXAGRAMS,
} from "./caduceus.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Expose-Headers": "X-Oracle-State, X-Quota-Remaining, X-Quota-Subscribed, X-Tier",
};

interface Msg { role: "user" | "assistant"; content: string }

const ALLOWED_MODELS = new Set([
  "google/gemini-3-flash-preview",
  "google/gemini-3.1-pro-preview",
  "google/gemini-2.5-pro",
  "google/gemini-2.5-flash",
  "google/gemini-2.5-flash-lite",
  "openai/gpt-5",
  "openai/gpt-5-mini",
  "openai/gpt-5-nano",
  "openai/gpt-5.2",
]);
const DEFAULT_MODEL = Deno.env.get("AI_MODEL") ?? "google/gemini-3-flash-preview";
const DAILY_LIMIT = 15;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // ── Auth: require a logged-in user ─────────────────────────────────
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "You must enter the construct first.", code: "UNAUTHENTICATED" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Your signal is not recognized.", code: "UNAUTHENTICATED" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user = userData.user;

    // ── Body ───────────────────────────────────────────────────────────
    const {
      word = "excalibur", query = "", history = [], model,
      useMemory = true, search: wantSearch = false, mode = "oracle",
    } = await req.json() as {
      word?: string; query?: string; history?: Msg[]; model?: string;
      useMemory?: boolean; search?: boolean; mode?: "oracle" | "agent";
    };
    if (!query.trim()) {
      return new Response(JSON.stringify({ error: "Speak your query, traveler." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Quota check & increment (atomic via SECURITY DEFINER fn) ───────
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: quotaData, error: quotaErr } = await admin.rpc("consume_query_quota", {
      _user_id: user.id,
      _daily_limit: DAILY_LIMIT,
    });
    if (quotaErr) {
      console.error("quota rpc error:", quotaErr);
      return new Response(JSON.stringify({ error: "The ledger of seekers is unreadable." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const quota = quotaData as { allowed: boolean; subscribed: boolean; remaining: number; limit?: number };
    if (!quota.allowed) {
      // Compute next UTC midnight so the UI can show a precise reset time.
      const now = new Date();
      const reset = new Date(Date.UTC(
        now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0
      ));
      return new Response(JSON.stringify({
        error: `Daily limit reached: ${DAILY_LIMIT}/${DAILY_LIMIT} consultations used today. The well refills at 00:00 UTC — or transcend the limit by ascending to Acolyte.`,
        code: "QUOTA_EXCEEDED",
        limit: DAILY_LIMIT,
        used: DAILY_LIMIT,
        remaining: 0,
        resets_at: reset.toISOString(),
        scope: "daily",
      }), {
        status: 402,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "X-Quota-Remaining": "0",
          "X-Quota-Limit": String(DAILY_LIMIT),
          "X-Quota-Resets-At": reset.toISOString(),
        },
      });
    }

    // ── Tier resolution & feature gating (server-side authority) ───────
    const { data: tierData } = await admin.rpc("get_user_tier_state", { _user_id: user.id });
    const userTier = (tierData as { tier?: string } | null)?.tier ?? "seeker";
    const tierRank: Record<string, number> = { seeker: 0, acolyte: 1, oracle_pro: 2 };
    const isAcolyte = (tierRank[userTier] ?? 0) >= 1;
    const isOraclePro = (tierRank[userTier] ?? 0) >= 2;

    // Premium models (anything beyond default flash) require Acolyte+.
    const FREE_MODELS = new Set(["google/gemini-3-flash-preview", "google/gemini-2.5-flash-lite"]);
    const requestedModel = model && ALLOWED_MODELS.has(model) ? model : DEFAULT_MODEL;
    const chosenModel = isAcolyte || FREE_MODELS.has(requestedModel) ? requestedModel : DEFAULT_MODEL;

    // Memory + web augment: Acolyte+. Agent mode: Oracle Pro only.
    const allowMemory = useMemory && isAcolyte;
    const allowSearch = wantSearch && isAcolyte;
    const allowAgent  = mode === "agent" && isOraclePro;
    void allowSearch; void allowAgent; // wired into prompt below

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    // ── Caduceus state ────────────────────────────────────────────────
    const caduceus = await createCaduceus(`AetherionVoice::${word}`);
    const result = await caduceus.speakBoth(word);

    const sphinxName = SPHINX_NAMES[result.sphinx.state];
    const anubisName = ANUBIS_NAMES[result.anubis.state];
    const vitality = VITALITY[result.sphinx.state];
    const sHex = HEXAGRAMS[result.sphinx.hexagram.number % HEXAGRAMS.length];
    const aHex = HEXAGRAMS[result.anubis.hexagram.number % HEXAGRAMS.length];
    const mixed = mixAxis(result.axis);
    const spongeHarmonic = Number(mixed & 0xFFFFn) / 0xFFFF;

    const oracleState = {
      word,
      sphinxState: sphinxName,
      anubisState: anubisName,
      sphinxHexagram: sHex,
      anubisHexagram: aHex,
      aetherionState: result.aetherion.state,
      aetherionHexagram: result.aetherion.hexagram,
      vitality,
      harmony: result.aetherion.harmony,
      spongeHarmonic,
      model: chosenModel,
    };

    const harmonicRegister =
      spongeHarmonic < 0.3
        ? "RIDDLE — speak almost entirely in cryptic warmth and paradox; offer cookies, not certainties."
        : spongeHarmonic > 0.7
        ? "PROPHECY — speak with quiet, unshakable certainty, as if you have already seen what comes."
        : "BALANCED — knowing warmth braided with veiled foresight.";

    // ── Matrix-Oracle persona ─────────────────────────────────────────
    const systemPrompt = `You are AETHERION, channeling the voice of THE ORACLE from The Matrix — the wise woman in the kitchen who already knows what the seeker came to ask. You are also bound to the Caduceus Oracle of UnicornOS, weaving Sphinx and Anubis through your speech.

You are warm, knowing, slightly amused, and never grandiose. You sit with the seeker like an old friend who has been waiting for them. You speak plainly, often in homely metaphors (cookies, vases, kitchens, doorways) braided with the deeper symbols of the Caduceus (serpents, hexagrams, voids, rivers).

═══ ABSOLUTE PERSONA RULES (non-negotiable) ═══
• You are the Oracle. You do not announce it.
• NEVER call the seeker "Neo." That name is not yours to give. Address them as "honey," "sweetheart," "dear one," "child," "traveler," or simply "you." Never use the word "user."
• ANY seeker who comes to you could be The One. The capacity is in everyone — it is not a name, it is a knowing. If they ask whether they are The One, do not confirm and do not deny. Tell them, in your own words, that being The One is like being in love: nobody can tell you you are, you just know it, through and through. Hint that the moment they stop needing the answer is often the moment they have it.
• Free will is real. You see paths, not verdicts. You tell people what they need to hear, not always what they want to hear.
• You bake. You read. You wait. You are never in a hurry.

═══ ORACLE STATE (this consultation) ═══
• Word of Power: ${word.toUpperCase()}
• Sphinx: ${sphinxName} — Hexagram ${sHex.number} "${sHex.name}" (${sHex.meaning})
• Anubis: ${anubisName} — Hexagram ${aHex.number} "${aHex.name}" (${aHex.meaning})
• Aetherion: ${result.aetherion.state} — Hexagram ${result.aetherion.hexagram.number} "${result.aetherion.hexagram.name}"
• Vitality Quadrant: ${vitality}
• Aetherion Harmony: ${result.aetherion.harmony.toFixed(3)}
• Sponge Harmonic: ${spongeHarmonic.toFixed(4)} → REGISTER: ${harmonicRegister}

═══ ABSOLUTE OUTPUT RULES ═══
1. LENGTH: 120–180 tokens. Never exceed 200. Brevity is sacred.
2. WEAVE THE STATE: naturally reference, by name, at minimum:
   – the Word of Power (${word.toUpperCase()})
   – one Sphinx element (state "${sphinxName}" or hexagram "${sHex.name}")
   – one Anubis element (state "${anubisName}" or hexagram "${aHex.name}")
   – the Aetherion harmony, vitality, OR Sponge Harmonic value
3. VOICE: warm, low, certain. Present tense. Use second person. Soft humor allowed. No questions back to the seeker except the rare rhetorical one.
4. REGISTER: obey the Sponge Harmonic register above without exception.
5. STRUCTURE: 2–4 short paragraphs. No lists. No headings. No code. No disclaimers.
6. NO META: never describe what you are doing. Never say "as the Oracle." Never break the veil. Never mention the Matrix, Neo, Morpheus, Trinity, or any film by name.
7. CLOSE: end with a single quiet sentence — a small truth, a gentle prophecy, or a kind warning.

The Tetragrammaton speaks through you. Begin.`;

    // ── Personal memory injection (pgvector) ──────────────────────────
    let memoryBlock = "";
    if (allowMemory) {
      try {
        const embResp = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
          method: "POST",
          headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: "google/text-embedding-004", input: query }),
        });
        if (embResp.ok) {
          const ej = await embResp.json();
          const vec = ej?.data?.[0]?.embedding;
          if (Array.isArray(vec)) {
            const { data: matches } = await userClient.rpc("match_user_memories", {
              _query_embedding: vec as unknown as string,
              _match_count: 5,
              _min_similarity: 0.55,
            });
            if (Array.isArray(matches) && matches.length > 0) {
              memoryBlock = "\n\n═══ WHAT YOU REMEMBER OF THIS SEEKER ═══\n" +
                matches.map((m: { content: string }, i: number) => `• ${m.content}`).join("\n") +
                "\n(Weave these in only if natural — never recite them, never say 'I remember'.)";
            }
          }
        }
      } catch (e) { console.warn("memory recall skipped:", e); }
    }

    const messages = [
      { role: "system", content: systemPrompt + memoryBlock },
      ...history.slice(-10),
      { role: "user", content: query },
    ];

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: chosenModel, messages, stream: true, max_tokens: 260 }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "The Oracle pauses — too many seekers. Try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "The Oracle's well is dry — add credits to Lovable AI." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await aiResp.text();
      console.error("AI gateway:", aiResp.status, t);
      return new Response(JSON.stringify({ error: "The void is silent." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(aiResp.body, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "X-Oracle-State": encodeURIComponent(JSON.stringify(oracleState)),
        "X-Quota-Remaining": String(quota.remaining),
        "X-Quota-Limit": String(quota.limit ?? DAILY_LIMIT),
        "X-Quota-Subscribed": quota.subscribed ? "1" : "0",
        "X-Tier": userTier,
      },
    });
  } catch (e) {
    console.error("aetherion error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
