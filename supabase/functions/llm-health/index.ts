// Temporary diagnostic: checks the Groq key validity. Returns status + provider
// error message only — never the key itself.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const key = Deno.env.get("GROQ_API_KEY")?.trim() ?? "";
  const shape = {
    present: key.length > 0,
    length: key.length,
    prefix: key.slice(0, 4), // gsk_ expected — not sensitive
    hasWhitespace: /\s/.test(key),
  };
  let groq: unknown = null;
  if (key) {
    const r = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
    });
    const body = await r.text();
    groq = { status: r.status, body: body.slice(0, 300) };
  }
  return new Response(JSON.stringify({ shape, groq }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
