// Shared LLM client for all Aetherion oracle/dream/terminal calls.
// Admin-scoped: if ADMIN_LLM_BASE_URL / ADMIN_LLM_MODEL / ADMIN_LLM_API_KEY are set,
// every call routes through that endpoint. Otherwise falls back to Lovable AI Gateway.
// All providers must speak OpenAI-compatible /v1/chat/completions.

const LOVABLE_BASE = "https://ai.gateway.lovable.dev/v1";
const LOVABLE_DEFAULT_MODEL = "google/gemini-3-flash-preview";

export interface LlmConfig {
  provider: "lovable" | "admin";
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface ChatArgs {
  system?: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  model?: string;
  jsonObject?: boolean;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface ChatResult {
  text: string;
  provider: "lovable" | "admin";
  model: string;
}

export function resolveLlmConfig(): LlmConfig {
  const adminUrl = Deno.env.get("ADMIN_LLM_BASE_URL")?.trim();
  const adminModel = Deno.env.get("ADMIN_LLM_MODEL")?.trim();
  const adminKey = Deno.env.get("ADMIN_LLM_API_KEY")?.trim();
  if (adminUrl && adminModel) {
    return {
      provider: "admin",
      baseUrl: adminUrl.replace(/\/$/, ""),
      model: adminModel,
      apiKey: adminKey ?? "",
    };
  }
  return {
    provider: "lovable",
    baseUrl: LOVABLE_BASE,
    model: LOVABLE_DEFAULT_MODEL,
    apiKey: Deno.env.get("LOVABLE_API_KEY") ?? "",
  };
}

export async function chat(cfg: LlmConfig, args: ChatArgs): Promise<ChatResult> {
  const messages = [...args.messages];
  if (args.system) messages.unshift({ role: "system", content: args.system });

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.apiKey) headers["Authorization"] = `Bearer ${cfg.apiKey}`;

  const body: Record<string, unknown> = {
    model: args.model ?? cfg.model,
    messages,
  };
  if (args.jsonObject) body.response_format = { type: "json_object" };
  if (args.temperature !== undefined) body.temperature = args.temperature;
  if (args.maxTokens !== undefined) body.max_tokens = args.maxTokens;

  const r = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: args.signal,
  });
  if (r.status === 429) throw new Error("RATE_LIMIT");
  if (r.status === 402) throw new Error("CREDITS_EXHAUSTED");
  if (r.status === 401 || r.status === 403) throw new Error("AUTH_FAILED");
  if (!r.ok) throw new Error(`AI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const json = await r.json();
  const text = json?.choices?.[0]?.message?.content ?? "";
  return { text, provider: cfg.provider, model: String(body.model) };
}
