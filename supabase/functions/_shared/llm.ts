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

// In-process cache for app_settings overrides (15s TTL) to avoid an extra
// DB roundtrip on every model call.
type SettingsCache = { at: number; map: Record<string, unknown> };
let _settingsCache: SettingsCache | null = null;

async function loadOverrides(): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (_settingsCache && now - _settingsCache.at < 15_000) return _settingsCache.map;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return {};
  try {
    const r = await fetch(`${url}/rest/v1/app_settings?select=key,value`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!r.ok) return {};
    const rows = (await r.json()) as Array<{ key: string; value: unknown }>;
    const map: Record<string, unknown> = {};
    for (const row of rows) map[row.key] = row.value;
    _settingsCache = { at: now, map };
    return map;
  } catch {
    return {};
  }
}

function unwrap(v: unknown): string | undefined {
  if (typeof v === "string") return v.trim() || undefined;
  if (v && typeof v === "object" && "value" in (v as any)) {
    const inner = (v as any).value;
    if (typeof inner === "string") return inner.trim() || undefined;
  }
  return undefined;
}

export async function resolveLlmConfig(): Promise<LlmConfig> {
  const overrides = await loadOverrides();
  const adminUrl = unwrap(overrides.ADMIN_LLM_BASE_URL) ?? Deno.env.get("ADMIN_LLM_BASE_URL")?.trim();
  const adminModel = unwrap(overrides.ADMIN_LLM_MODEL) ?? Deno.env.get("ADMIN_LLM_MODEL")?.trim();
  const adminKey = unwrap(overrides.ADMIN_LLM_API_KEY) ?? Deno.env.get("ADMIN_LLM_API_KEY")?.trim();
  if (adminUrl && adminModel) {
    return {
      provider: "admin",
      baseUrl: adminUrl.replace(/\/$/, ""),
      model: adminModel,
      apiKey: adminKey ?? "",
    };
  }
  const lovableModel = unwrap(overrides.AI_MODEL) ?? Deno.env.get("AI_MODEL")?.trim() ?? LOVABLE_DEFAULT_MODEL;
  return {
    provider: "lovable",
    baseUrl: LOVABLE_BASE,
    model: lovableModel,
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

// Streaming chat. Returns a ReadableStream<Uint8Array> of newline-delimited
// JSON deltas: `{"delta":"...token..."}\n` plus a final `{"done":true}\n`.
// Internally consumes OpenAI-compatible SSE (`data: {...}\n\n`) from the
// active provider (Lovable AI gateway, OpenAI, Groq, OpenRouter, Cerebras,
// Google AI Studio, Ollama, etc.) and re-emits clean NDJSON so the browser
// doesn't need an SSE parser.
export async function chatStream(cfg: LlmConfig, args: ChatArgs): Promise<{
  stream: ReadableStream<Uint8Array>;
  provider: "lovable" | "admin";
  model: string;
}> {
  const messages = [...args.messages];
  if (args.system) messages.unshift({ role: "system", content: args.system });

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.apiKey) headers["Authorization"] = `Bearer ${cfg.apiKey}`;

  const body: Record<string, unknown> = {
    model: args.model ?? cfg.model,
    messages,
    stream: true,
  };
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
  if (!r.ok || !r.body) {
    throw new Error(`AI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  }

  const upstream = r.body;
  const model = String(body.model);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      let buffer = "";
      const emit = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // SSE frames are separated by blank lines.
          let idx;
          while ((idx = buffer.indexOf("\n\n")) !== -1) {
            const frame = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            for (const line of frame.split("\n")) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const payload = trimmed.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;
              try {
                const parsed = JSON.parse(payload);
                const delta = parsed?.choices?.[0]?.delta?.content;
                if (typeof delta === "string" && delta.length) emit({ delta });
              } catch {
                // ignore partial / non-JSON keepalives
              }
            }
          }
        }
        emit({ done: true, model });
      } catch (e) {
        emit({ error: (e as Error).message });
      } finally {
        controller.close();
      }
    },
    cancel() {
      try { upstream.cancel(); } catch { /* noop */ }
    },
  });

  return { stream, provider: cfg.provider, model };
}
