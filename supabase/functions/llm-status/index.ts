// Public status endpoint: reports Caduceus LLM availability.
// Used by the frontend to confirm on-origin AI is active — no outside keys required.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { resolveLlmConfig, CADUCEUS_LLM_MODEL } from "../_shared/llm.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const cfg = await resolveLlmConfig();
    return new Response(
      JSON.stringify({
        configured: true,
        provider: cfg.provider,
        model: cfg.model,
        host: "on-origin",
        engine: CADUCEUS_LLM_MODEL,
        message: "Caduceus LLM is active on this origin. No outside AI services are used.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(
      JSON.stringify({
        configured: false,
        message: "Caduceus engine unavailable — contact support.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } },
    );
  }
});
