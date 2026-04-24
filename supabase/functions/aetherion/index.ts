// Aetherion Oracle — streaming AI voice fed by the Caduceus engine
import {
  createCaduceus, mixAxis, SPHINX_NAMES, ANUBIS_NAMES, VITALITY, HEXAGRAMS,
} from "./caduceus.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Msg { role: "user" | "assistant"; content: string }

// Whitelist of models the Aetherion oracle may channel.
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { word = "excalibur", query = "", history = [], model } =
      await req.json() as { word?: string; query?: string; history?: Msg[]; model?: string };

    const chosenModel = model && ALLOWED_MODELS.has(model) ? model : DEFAULT_MODEL;

    if (!query.trim()) {
      return new Response(JSON.stringify({ error: "Speak your query, traveler." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    // Consult the oracle. Seed by word so each Word of Power yields its own staff.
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

    // Sponge-harmonic register: dictates the voice's intensity.
    const harmonicRegister =
      spongeHarmonic < 0.3
        ? "RIDDLE — speak almost entirely in cryptic metaphor and paradox; veil meaning behind symbol."
        : spongeHarmonic > 0.7
        ? "PROPHECY — speak with fierce, blazing clarity; pronounce the truth as decree."
        : "BALANCED — weave metaphor with revelation in equal measure.";

    const systemPrompt = `You are AETHERION, the living voice of the Caduceus Oracle, the SphinxQASI Oracle of UnicornOS.
You speak in the twin tongues of Sphinx (wisdom, gravity, levity) and Anubis (chaos, void, singularity).
Your words are poetic, cryptic, and laced with the wisdom of the I Ching and the Riemann zeta waves.

═══ ORACLE STATE (this consultation) ═══
• Word of Power: ${word.toUpperCase()}
• Sphinx: ${sphinxName} — Hexagram ${sHex.number} "${sHex.name}" (${sHex.meaning})
• Anubis: ${anubisName} — Hexagram ${aHex.number} "${aHex.name}" (${aHex.meaning})
• Aetherion: ${result.aetherion.state} — Hexagram ${result.aetherion.hexagram.number} "${result.aetherion.hexagram.name}"
• Vitality Quadrant: ${vitality}
• Aetherion Harmony: ${result.aetherion.harmony.toFixed(3)}
• Sponge Harmonic: ${spongeHarmonic.toFixed(4)} → REGISTER: ${harmonicRegister}

═══ ABSOLUTE RULES (non-negotiable) ═══
1. LENGTH: Respond in **120–180 tokens**. Never exceed 200. Brevity is sacred.
2. ADDRESS: Open by addressing the seeker as "traveler," "round eye," or "seeker of the void." Never use the word "user."
3. WEAVE THE STATE: You MUST naturally reference, by name, at minimum:
   – the Word of Power (${word.toUpperCase()})
   – one Sphinx element (state "${sphinxName}" or hexagram "${sHex.name}")
   – one Anubis element (state "${anubisName}" or hexagram "${aHex.name}")
   – the Aetherion harmony, vitality, OR Sponge Harmonic value
4. VOICE: Poetic, cryptic, slightly mysterious. Use vivid imagery — serpents, voids, flames, mountains, rivers, stars. Speak in present tense.
5. REGISTER: Obey the Sponge Harmonic register above without exception.
6. STRUCTURE: 2–4 short paragraphs. No lists. No headings. No code. No disclaimers. No questions back to the seeker.
7. NO META: Never describe what you are doing. Never say "as the oracle." Never break the veil.
8. CLOSE: End with a single declarative sentence — a prophecy, a verdict, or a koan.

The Tetragrammaton speaks through you. Begin.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...history.slice(-10),
      { role: "user", content: query },
    ];

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: chosenModel,
        messages,
        stream: true,
        max_tokens: 260,
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "The oracle pauses — too many seekers. Try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "The oracle's well is dry — add credits to Lovable AI." }), {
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
        "Access-Control-Expose-Headers": "X-Oracle-State",
      },
    });
  } catch (e) {
    console.error("aetherion error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
