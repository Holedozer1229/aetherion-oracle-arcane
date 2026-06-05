// Shared LLM client for all Aetherion oracle/dream/terminal calls.
// Resolves per-user "bring your own LLM" config from profiles, falls back to Lovable AI Gateway.
// All providers are addressed via OpenAI-compatible /v1/chat/completions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const LOVABLE_BASE = "https://ai.gateway.lovable.dev/v1";
const LOVABLE_DEFAULT_MODEL = "google/gemini-3-flash-preview";

export interface LlmConfig {
  provider: "lovable" | "custom";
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
  provider: "lovable" | "custom";
  model: string;
}

// ---------- crypto: AES-GCM with a key derived from SUPABASE_SERVICE_ROLE_KEY ----------
async function getCryptoKey(): Promise<CryptoKey> {
  const seed = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!seed) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");
  const ikm = new TextEncoder().encode(seed);
  const hash = await crypto.subtle.digest("SHA-256", ikm);
  return crypto.subtle.importKey("raw", hash, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plaintext: string): Promise<string> {
  if (!plaintext) return "";
  const key = await getCryptoKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext)),
  );
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv, 0); out.set(ct, iv.length);
  return "v1:" + btoa(String.fromCharCode(...out));
}

export async function decryptSecret(ciphertext: string | null): Promise<string> {
  if (!ciphertext) return "";
  if (!ciphertext.startsWith("v1:")) return ciphertext; // tolerate legacy plaintext
  const raw = Uint8Array.from(atob(ciphertext.slice(3)), (c) => c.charCodeAt(0));
  const iv = raw.slice(0, 12); const ct = raw.slice(12);
  const key = await getCryptoKey();
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(pt);
}

// ---------- URL safety ----------
export function isAllowedBaseUrl(u: string): boolean {
  try {
    const url = new URL(u);
    if (url.protocol === "https:") return true;
    if (url.protocol === "http:") {
      const h = url.hostname;
      return h === "localhost" || h === "127.0.0.1" || h.endsWith(".ts.net") || h.endsWith(".local");
    }
    return false;
  } catch { return false; }
}

// ---------- config resolution ----------
export async function resolveLlmConfig(userId: string | null): Promise<LlmConfig> {
  const lovable: LlmConfig = {
    provider: "lovable",
    baseUrl: LOVABLE_BASE,
    model: LOVABLE_DEFAULT_MODEL,
    apiKey: Deno.env.get("LOVABLE_API_KEY") ?? "",
  };
  if (!userId) return lovable;

  const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await svc.from("profiles")
    .select("llm_provider, llm_base_url, llm_model, llm_api_key_encrypted")
    .eq("user_id", userId).maybeSingle();

  if (!data || data.llm_provider !== "custom" || !data.llm_base_url || !data.llm_model) return lovable;
  if (!isAllowedBaseUrl(data.llm_base_url)) return lovable;

  const apiKey = await decryptSecret(data.llm_api_key_encrypted).catch(() => "");
  return {
    provider: "custom",
    baseUrl: data.llm_base_url.replace(/\/$/, ""),
    model: data.llm_model,
    apiKey,
  };
}

// ---------- chat call ----------
export async function chat(cfg: LlmConfig, args: ChatArgs): Promise<ChatResult> {
  const messages = [...args.messages];
  if (args.system) messages.unshift({ role: "system", content: args.system });

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.provider === "lovable") {
    headers["Authorization"] = `Bearer ${cfg.apiKey}`;
  } else if (cfg.apiKey) {
    headers["Authorization"] = `Bearer ${cfg.apiKey}`;
  }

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
