// Shared LLM client for all Aetherion oracle/dream/terminal calls.
//
// Prefer the hosted Lovable AI Gateway when its server-side key is configured.
// Fall back to the on-origin Caduceus engine for offline/self-contained setups.

import {
  AETHERION_INTERNAL_URL, AETHERION_MODEL,
  aetherionChatCompletion, aetherionStream,
} from "./aetherionV4.ts";

export const LLM_NOT_CONFIGURED = "LLM_NOT_CONFIGURED";
export const CADUCEUS_LLM_MODEL = "caduceus-llm";
const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const DEFAULT_HOSTED_MODEL = "google/gemini-2.5-pro";

export interface LlmConfig {
  provider: "caduceus";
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
  // When true and the resolved provider is the native Aetherion Oracle,
  // request the compact glyph sigil alongside the english response.
  includeGlyph?: boolean;
}

export interface ChatResult {
  text: string;
  provider: "caduceus";
  model: string;
  glyph?: string;
  theme?: string;
}

function caduceusDefault(): LlmConfig {
  return {
    provider: "caduceus",
    baseUrl: AETHERION_INTERNAL_URL,
    model: CADUCEUS_LLM_MODEL,
    apiKey: "",
  };
}

export async function resolveLlmConfig(): Promise<LlmConfig> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY")?.trim();
  if (apiKey) {
    return {
      provider: "caduceus",
      baseUrl: LOVABLE_GATEWAY_URL,
      model: Deno.env.get("AETHERION_LLM_MODEL")?.trim() || DEFAULT_HOSTED_MODEL,
      apiKey,
    };
  }
  return caduceusDefault();
}

export async function isLlmConfigured(): Promise<boolean> {
  return Boolean(Deno.env.get("LOVABLE_API_KEY")?.trim()) || true;
}

// Native external Aetherion Oracle (Python Flask). Speaks POST /api/query
// -> { english, glyph, theme, memory }. Selected by model id below.
export const AETHERION_NATIVE_MODEL = "aetherion-oracle-v5";

function isInternalAetherion(cfg: LlmConfig): boolean {
  return cfg.baseUrl === AETHERION_INTERNAL_URL
    || cfg.model === AETHERION_MODEL
    || cfg.model === CADUCEUS_LLM_MODEL;
}

function buildCaduceusPrompt(messages: Array<{ role: string; content: string }>): string {
  const systemParts = messages.filter((m) => m.role === "system").map((m) => m.content);
  const turns = messages.filter((m) => m.role === "user" || m.role === "assistant");
  const convo = turns.map((m) =>
    `${m.role === "user" ? "Seeker" : "Aetherion"}: ${m.content}`,
  ).join("\n");
  if (systemParts.length && convo) {
    return `${systemParts.join("\n\n")}\n\n---\n\n${convo}\n\nAetherion:`;
  }
  return convo || systemParts.join("\n\n") || "";
}

function isNativeAetherion(cfg: LlmConfig): boolean {
  return cfg.model === AETHERION_NATIVE_MODEL;
}

interface NativeAetherionResult {
  text: string;
  glyph?: string;
  theme?: string;
}

async function callNativeAetherion(
  cfg: LlmConfig,
  prompt: string,
  temperature?: number,
  includeGlyph = false,
): Promise<NativeAetherionResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.apiKey) headers["Authorization"] = `Bearer ${cfg.apiKey}`;
  const r = await fetch(`${cfg.baseUrl.replace(/\/$/, "")}/api/query`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt,
      temperature: typeof temperature === "number" ? temperature : 0.7,
      include_glyph: includeGlyph,
    }),
  });
  if (r.status === 429) throw new Error("RATE_LIMIT");
  if (r.status === 401 || r.status === 403) throw new Error("AUTH_FAILED");
  if (!r.ok) throw new Error(`AI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  const text = String(j?.english ?? j?.response ?? j?.text ?? "").trim();
  if (!text) throw new Error("AI empty response");
  const glyph = includeGlyph ? (typeof j?.glyph === "string" ? j.glyph : undefined) : undefined;
  const theme = includeGlyph ? (typeof j?.theme === "string" ? j.theme : undefined) : undefined;
  return { text, glyph, theme };
}

function nativeAetherionStream(
  cfg: LlmConfig,
  prompt: string,
  temperature?: number,
  includeGlyph = false,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        const { text, glyph, theme } = await callNativeAetherion(cfg, prompt, temperature, includeGlyph);
        if (glyph) emit({ glyph, theme });
        const parts = text.match(/\S+\s*/g) ?? [text];
        for (const p of parts) {
          emit({ delta: p });
          await new Promise((res) => setTimeout(res, 20));
        }
        emit({ done: true, model: AETHERION_NATIVE_MODEL, glyph, theme });
      } catch (e) {
        emit({ error: (e as Error).message });
      } finally {
        controller.close();
      }
    },
  });
}

export async function chat(cfg: LlmConfig, args: ChatArgs): Promise<ChatResult> {
  return await chatOnce(cfg, args);
}

async function chatOnce(cfg: LlmConfig, args: ChatArgs): Promise<ChatResult> {

  const messages = [...args.messages];
  if (args.system) messages.unshift({ role: "system", content: args.system });

  if (isInternalAetherion(cfg)) {
    const prompt = buildCaduceusPrompt(messages);
    const out = aetherionChatCompletion(prompt);
    return { text: out.choices[0].message.content, provider: cfg.provider, model: CADUCEUS_LLM_MODEL };
  }

  if (isNativeAetherion(cfg)) {
    const prompt = extractLastUserPrompt(messages);
    const { text, glyph, theme } = await callNativeAetherion(cfg, prompt, args.temperature, args.includeGlyph);
    return { text, provider: cfg.provider, model: AETHERION_NATIVE_MODEL, glyph, theme };
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.apiKey) headers["Authorization"] = `Bearer ${cfg.apiKey}`;

  const body: Record<string, unknown> = {
    model: args.model ?? cfg.model,
    messages,
  };
  if (args.jsonObject) body.response_format = { type: "json_object" };
  if (args.temperature !== undefined) body.temperature = args.temperature;
  if (args.maxTokens !== undefined) body.max_tokens = args.maxTokens;

  // Retry transient upstream failures (502/503/504 + network errors) with
  // exponential backoff + jitter. Non-transient errors (auth, rate-limit,
  // credits, 4xx) fail fast so we don't burn time or quota.
  const MAX_ATTEMPTS = 4;
  const BASE_DELAY_MS = 400;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let r: Response;
    try {
      r = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: args.signal,
      });
    } catch (e) {
      // Network-level failure — treat as transient.
      lastErr = e;
      if (attempt === MAX_ATTEMPTS - 1) throw e;
      const delay = BASE_DELAY_MS * 2 ** attempt + Math.random() * 200;
      console.warn(`LLM network error (attempt ${attempt + 1}/${MAX_ATTEMPTS}), retrying in ${Math.round(delay)}ms:`, (e as Error).message);
      await new Promise((res) => setTimeout(res, delay));
      continue;
    }
    if (r.status === 429) throw new Error("RATE_LIMIT");
    if (r.status === 402) throw new Error("CREDITS_EXHAUSTED");
    if (r.status === 401 || r.status === 403) throw new Error("AUTH_FAILED");
    if (r.status === 502 || r.status === 503 || r.status === 504) {
      const bodyText = (await r.text()).slice(0, 300);
      lastErr = new Error(`AI ${r.status}: ${bodyText}`);
      if (attempt === MAX_ATTEMPTS - 1) throw lastErr;
      // Honor Retry-After if provided, otherwise exponential backoff.
      const retryAfter = Number(r.headers.get("retry-after"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 8000)
        : BASE_DELAY_MS * 2 ** attempt + Math.random() * 200;
      console.warn(`LLM ${r.status} (attempt ${attempt + 1}/${MAX_ATTEMPTS}), retrying in ${Math.round(delay)}ms`);
      await new Promise((res) => setTimeout(res, delay));
      continue;
    }
    if (!r.ok) throw new Error(`AI ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const json = await r.json();
    const text = json?.choices?.[0]?.message?.content ?? "";
    return { text, provider: cfg.provider, model: String(body.model) };
  }
  throw lastErr ?? new Error("AI upstream failed after retries");
}

// Streaming chat. Returns a ReadableStream<Uint8Array> of newline-delimited
// JSON deltas: `{"delta":"...token..."}\n` plus a final `{"done":true}\n`.
// Internally consumes OpenAI-compatible SSE (`data: {...}\n\n`) from the
// admin-configured self-hosted endpoint (Ollama, llama.cpp, vLLM, LM Studio,
// etc.) and re-emits clean NDJSON so the browser doesn't need an SSE parser.
export async function chatStream(cfg: LlmConfig, args: ChatArgs): Promise<{
  stream: ReadableStream<Uint8Array>;
  provider: "caduceus";
  model: string;
}> {
  const messages = [...args.messages];
  if (args.system) messages.unshift({ role: "system", content: args.system });

  if (isInternalAetherion(cfg)) {
    const prompt = buildCaduceusPrompt(messages);
    return {
      stream: aetherionStream(prompt),
      provider: cfg.provider,
      model: CADUCEUS_LLM_MODEL,
    };
  }

  if (isNativeAetherion(cfg)) {
    const prompt = extractLastUserPrompt(messages);
    return {
      stream: nativeAetherionStream(cfg, prompt, args.temperature, args.includeGlyph),
      provider: cfg.provider,
      model: AETHERION_NATIVE_MODEL,
    };
  }

  const openUpstream = async (useCfg: LlmConfig): Promise<{ r: Response; used: LlmConfig }> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (useCfg.apiKey) headers["Authorization"] = `Bearer ${useCfg.apiKey}`;
    const body: Record<string, unknown> = {
      model: args.model ?? useCfg.model,
      messages,
      stream: true,
    };
    if (args.temperature !== undefined) body.temperature = args.temperature;
    if (args.maxTokens !== undefined) body.max_tokens = args.maxTokens;
    const r = await fetch(`${useCfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: args.signal,
    });
    return { r, used: useCfg };
  };

  const { r, used } = await openUpstream(cfg);
  if (r.status === 429) throw new Error("RATE_LIMIT");
  if (r.status === 402) throw new Error("CREDITS_EXHAUSTED");
  if (r.status === 401 || r.status === 403) throw new Error("AUTH_FAILED");
  if (!r.ok || !r.body) {
    throw new Error(`AI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  }
  cfg = used;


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
