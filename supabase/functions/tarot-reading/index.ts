// Tarot reading — Caduceus-flavored AI interpretation of a 3-card spread.
// Public (no auth). Calls Lovable AI Gateway directly.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

interface DrawnCard {
  position: string;
  role: string;
  name: string;
  reversed: boolean;
}

const ALLOWED_CARDS = new Set([
  "The Fool","The Magician","The High Priestess","The Empress","The Emperor",
  "The Hierophant","The Lovers","The Chariot","Strength","The Hermit",
  "Wheel of Fortune","Justice","The Hanged Man","Death","Temperance",
  "The Devil","The Tower","The Star","The Moon","The Sun",
  "Judgement","The World",
]);

const SYSTEM_PROMPT = `You are the Caduceus — the twin-serpent oracle of Aetherion.
You read tarot the way Hermes carried the staff: balancing opposites, holding tension between meanings.

You will be given:
- the seeker's question
- three Major Arcana drawn into a Past / Present / Future spread
- whether each card is upright or reversed

Write a reading in three short movements, one paragraph per card, then a closing line.
Voice: poetic but plainspoken; second-person; specific to the question; no fortune-telling certainty,
no disclaimers about "this is just for entertainment", no bullet lists, no markdown headings.
Use the card names. 180-260 words total. End with a single italicized aphorism on its own line.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "Caduceus engine offline." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({})) as { question?: unknown; cards?: unknown };
    const question = typeof body.question === "string" ? body.question.slice(0, 240).trim() : "";
    const rawCards = Array.isArray(body.cards) ? body.cards : [];
    if (!question) {
      return new Response(JSON.stringify({ error: "Whisper a question." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (rawCards.length !== 3) {
      return new Response(JSON.stringify({ error: "Three cards required." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const cards: DrawnCard[] = [];
    for (const c of rawCards as Array<Record<string, unknown>>) {
      const name = String(c.name ?? "");
      if (!ALLOWED_CARDS.has(name)) {
        return new Response(JSON.stringify({ error: `Unknown card: ${name}` }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      cards.push({
        position: String(c.position ?? "").slice(0, 32),
        role: String(c.role ?? "").slice(0, 64),
        name,
        reversed: Boolean(c.reversed),
      });
    }

    const userPrompt = [
      `Seeker's question: ${question}`,
      ``,
      `Spread:`,
      ...cards.map((c) => `- ${c.position} (${c.role}): ${c.name}${c.reversed ? " — reversed" : ""}`),
    ].join("\n");

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (aiRes.status === 429) {
      return new Response(JSON.stringify({ error: "The deck is overwhelmed — try again in a moment." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (aiRes.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!aiRes.ok) {
      const txt = await aiRes.text();
      return new Response(JSON.stringify({ error: `Caduceus error: ${txt.slice(0, 200)}` }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const json = await aiRes.json() as { choices?: Array<{ message?: { content?: string } }> };
    const interpretation = json.choices?.[0]?.message?.content ?? "";

    // Simple harmony hint from reversed count for the visual background.
    const reversedCount = cards.filter((c) => c.reversed).length;
    const harmony = Math.max(0, 1 - reversedCount / 3);

    return new Response(JSON.stringify({ interpretation, harmony }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
