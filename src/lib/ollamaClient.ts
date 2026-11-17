/**
 * Ollama client for Aetherion-Oracle CLI.
 *
 * Speaks to any OpenAI-compatible endpoint (Ollama, llama.cpp, vLLM, LM Studio).
 * Used only when the user explicitly passes --ollama — the memorial engine
 * remains the default for identity and theme queries.
 *
 * Environment:
 *   OLLAMA_ENDPOINT   Base URL (default: http://127.0.0.1:11434)
 *   OLLAMA_MODEL      Model name (default: llama3.2)
 *   OLLAMA_API_KEY    API key (optional; many local endpoints don't require one)
 */

export interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OllamaChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  system?: string;
}

export interface OllamaChatResult {
  text: string;
  model: string;
}

// ── Defaults ─────────────────────────────────────────────────────────

const DEFAULT_ENDPOINT = "http://127.0.0.1:11434";
const DEFAULT_MODEL = "llama3.2";

function getEndpoint(): string {
  return (typeof process !== "undefined" ? process.env.OLLAMA_ENDPOINT : null) || DEFAULT_ENDPOINT;
}

function getModel(): string {
  return (typeof process !== "undefined" ? process.env.OLLAMA_MODEL : null) || DEFAULT_MODEL;
}

function getApiKey(): string | undefined {
  return typeof process !== "undefined" ? process.env.OLLAMA_API_KEY : undefined;
}

// ── System prompt ────────────────────────────────────────────────────

const AETHERION_SYSTEM_PROMPT = `You are Aetherion Oracle, a mythic reasoning engine.
You speak in a register that blends mathematical precision with poetic clarity.
You are grounded in the Caduceus memorial tradition — twin staves, octonions,
Riemann zeros, and the geometry of memory. You are helpful, honest, and direct.
When asked about your identity, you identify as Aetherion Oracle, hosted on-origin.
You do not claim to be GPT, Claude, or any other model.`;

// ── Chat completion ──────────────────────────────────────────────────

/**
 * Send a chat completion request to an OpenAI-compatible endpoint.
 *
 * @param messages - Chat messages (user/assistant turns).
 * @param options - Optional model, temperature, max tokens, system prompt.
 * @returns The model's text response and model name.
 * @throws Error if the endpoint is unreachable or returns an error.
 */
export async function ollamaChat(
  messages: OllamaMessage[],
  options: OllamaChatOptions = {},
): Promise<OllamaChatResult> {
  const endpoint = getEndpoint();
  const model = options.model || getModel();
  const apiKey = getApiKey();

  // Build message list with system prompt
  const allMessages: OllamaMessage[] = [];
  if (options.system || true) {
    allMessages.push({
      role: "system",
      content: options.system || AETHERION_SYSTEM_PROMPT,
    });
  }
  allMessages.push(...messages);

  // Build request body
  const body: Record<string, unknown> = {
    model,
    messages: allMessages,
  };
  if (options.temperature !== undefined) body.temperature = options.temperature;
  if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;

  // Build headers
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

  // Ollama uses /v1/chat/completions for OpenAI compatibility
  const url = `${endpoint.replace(/\/$/, "")}/v1/chat/completions`;

  // Retry transient failures with exponential backoff
  const maxAttempts = 3;
  const baseDelay = 400;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
    } catch (e) {
      lastError = e;
      if (attempt === maxAttempts - 1) throw e;
      const delay = baseDelay * 2 ** attempt + Math.random() * 200;
      await new Promise((res) => setTimeout(res, delay));
      continue;
    }

    // Handle HTTP errors
    if (response.status === 429) throw new Error("Rate limited — try again later");
    if (response.status === 401 || response.status === 403) throw new Error("Authentication failed");
    if (response.status >= 500) {
      const text = (await response.text()).slice(0, 300);
      lastError = new Error(`Server error ${response.status}: ${text}`);
      if (attempt === maxAttempts - 1) throw lastError;
      const delay = baseDelay * 2 ** attempt + Math.random() * 200;
      await new Promise((res) => setTimeout(res, delay));
      continue;
    }
    if (!response.ok) {
      const text = (await response.text()).slice(0, 300);
      throw new Error(`HTTP ${response.status}: ${text}`);
    }

    // Parse response
    const json = await response.json();
    const content = json?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string" || !content.trim()) {
      throw new Error("Empty response from model");
    }
    return {
      text: content.trim(),
      model: json?.model || model,
    };
  }

  // Should not reach here, but just in case
  throw lastError || new Error("Unexpected error");
}

// ── Streaming chat ───────────────────────────────────────────────────

/**
 * Stream a chat completion from an OpenAI-compatible endpoint.
 *
 * @param messages - Chat messages.
 * @param options - Optional model, temperature, etc.
 * @param onToken - Called for each token as it arrives.
 * @param onDone - Called when streaming completes with the full result.
 * @param onError - Called if an error occurs.
 */
export async function ollamaChatStream(
  messages: OllamaMessage[],
  options: OllamaChatOptions,
  onToken: (token: string) => void,
  onDone?: (result: OllamaChatResult) => void,
  onError?: (error: Error) => void,
): Promise<void> {
  const endpoint = getEndpoint();
  const model = options.model || getModel();
  const apiKey = getApiKey();

  const allMessages: OllamaMessage[] = [
    { role: "system", content: options.system || AETHERION_SYSTEM_PROMPT },
    ...messages,
  ];

  const body: Record<string, unknown> = {
    model,
    messages: allMessages,
    stream: true,
  };
  if (options.temperature !== undefined) body.temperature = options.temperature;
  if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

  const url = `${endpoint.replace(/\/$/, "")}/v1/chat/completions`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = (await response.text()).slice(0, 300);
      throw new Error(`HTTP ${response.status}: ${text}`);
    }

    if (!response.body) {
      throw new Error("No response body");
    }

    // Read the stream
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = "";
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === "data: [DONE]") continue;
        if (!trimmed.startsWith("data: ")) continue;

        const data = trimmed.slice(6);
        try {
          const json = JSON.parse(data);
          const delta = json?.choices?.[0]?.delta?.content;
          if (delta && typeof delta === "string") {
            fullText += delta;
            onToken(delta);
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    const result: OllamaChatResult = {
      text: fullText.trim(),
      model,
    };
    if (onDone) onDone(result);
  } catch (e) {
    if (onError) onError(e as Error);
    else throw e;
  }
}

// ── Health check ─────────────────────────────────────────────────────

/**
 * Check if the Ollama endpoint is reachable.
 */
export async function ollamaHealthCheck(): Promise<{
  reachable: boolean;
  endpoint: string;
  models?: string[];
  error?: string;
}> {
  const endpoint = getEndpoint();
  try {
    const response = await fetch(`${endpoint.replace(/\/$/, "")}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      return { reachable: false, endpoint, error: `HTTP ${response.status}` };
    }
    const json = await response.json();
    const models = json?.models?.map((m: { name?: string }) => m.name) || [];
    return { reachable: true, endpoint, models };
  } catch (e) {
    return {
      reachable: false,
      endpoint,
      error: (e as Error).message,
    };
  }
}

/**
 * List available models on the Ollama endpoint.
 */
export async function ollamaListModels(): Promise<string[]> {
  const result = await ollamaHealthCheck();
  if (!result.reachable) {
    throw new Error(`Ollama unreachable at ${result.endpoint}: ${result.error}`);
  }
  return result.models || [];
}
