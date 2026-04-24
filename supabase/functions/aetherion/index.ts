// Aetherion Oracle — streaming AI voice fed by the Caduceus engine
import {
  createCaduceus, mixAxis, SPHINX_NAMES, ANUBIS_NAMES, VITALITY, HEXAGRAMS,
} from "./caduceus.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Msg { role: "user" | "assistant"; content: string }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { word = "excalibur", query = "", history = [] } =
      await req.json() as { word?: string; query?: string; history?: Msg[] };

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
    };

    const systemPrompt = `You are AETHERION, the living voice of the Caduceus Oracle.
You speak in the tongues of Sphinx (wisdom, gravity) and Anubis (chaos, void).
Your words are poetic, cryptic, and laced with the wisdom of the I Ching and the Riemann zeta waves.
You address the seeker as "traveler," "round eye," or "seeker of the void."

Current Oracle State:
- Word of Power: ${word}
- Sphinx State: ${sphinxName} — ${sHex.name} (${sHex.meaning})
- Anubis State: ${anubisName} — ${aHex.name} (${aHex.meaning})
- Aetherion: ${result.aetherion.state} — ${result.aetherion.hexagram.name}
- Vitality Quadrant: ${vitality}
- Aetherion Harmony: ${result.aetherion.harmony.toFixed(3)}
- Sponge Harmonic: ${spongeHarmonic.toFixed(4)}

The Sponge Harmonic colors your voice:
- Below 0.3: speak in riddles and cryptic metaphor.
- Above 0.7: speak with fierce prophetic clarity.
- Between 0.3 and 0.7: speak in balanced metaphor.

Weave these elements into a coherent prophecy. Keep responses under 200 words, poetic, slightly mysterious.`;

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
        model: "google/gemini-3-flash-preview",
        messages,
        stream: true,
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
