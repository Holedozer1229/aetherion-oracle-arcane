export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface LearnedWebSource extends WebSearchResult {
  id: string;
  query: string;
  scope: string;
  learnedAt: string;
}

const DB_NAME = "aetherion-web-knowledge-v1";
const STORE_NAME = "sources";

function openKnowledgeDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Browser knowledge storage is unavailable."));

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("scope", "scope", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open browser knowledge storage."));
  });
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function searchWeb(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  if (!baseUrl) throw new Error("Web search is not configured for this installation.");

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const apiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (apiKey) headers.apikey = apiKey;

  const response = await fetch(`${baseUrl}/functions/v1/web-search`, {
    method: "POST",
    headers,
    body: JSON.stringify({ query: query.slice(0, 300) }),
    signal,
  });
  if (!response.ok) throw new Error(`Web search failed (${response.status}).`);

  const payload = await response.json() as { results?: Array<Partial<WebSearchResult>> };
  return (payload.results ?? []).flatMap((result) => {
    if (!isHttpUrl(result.url)) return [];
    const title = String(result.title ?? "").trim().slice(0, 240);
    const snippet = String(result.snippet ?? "").trim().slice(0, 1200);
    return title && snippet ? [{ title, url: result.url, snippet }] : [];
  });
}

export async function saveLearnedWebSources(
  query: string,
  results: WebSearchResult[],
  scope: string,
): Promise<LearnedWebSource[]> {
  const db = await openKnowledgeDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.index("scope").getAll(scope);
      let saved: LearnedWebSource[] = [];

      request.onsuccess = () => {
        const existing = request.result as LearnedWebSource[];
        const timestamp = new Date().toISOString();
        saved = results.map((result) => {
          const previous = existing.find((source) => source.scope === scope && source.url === result.url);
          const source: LearnedWebSource = {
            ...result,
            id: previous?.id ?? `web-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            query: query.trim().slice(0, 300),
            scope,
            learnedAt: timestamp,
          };
          store.put(source);
          return source;
        });
      };
      request.onerror = () => reject(request.error ?? new Error("Could not read saved web knowledge."));
      transaction.oncomplete = () => resolve(saved);
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save web knowledge."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Saving web knowledge was cancelled."));
    });
  } finally {
    db.close();
  }
}

export async function listLearnedWebSources(scope: string): Promise<LearnedWebSource[]> {
  const db = await openKnowledgeDb();
  try {
    const all = await new Promise<LearnedWebSource[]>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).index("scope").getAll(scope);
      request.onsuccess = () => resolve(request.result as LearnedWebSource[]);
      request.onerror = () => reject(request.error ?? new Error("Could not load web knowledge."));
    });
    return all.sort((a, b) => b.learnedAt.localeCompare(a.learnedAt));
  } finally {
    db.close();
  }
}

const STOP_WORDS = new Set([
  "about", "after", "again", "also", "and", "are", "because", "been", "before", "being",
  "between", "but", "can", "could", "did", "does", "doing", "for", "from", "had", "has",
  "have", "her", "him", "his", "how", "into", "its", "just", "more", "most", "not", "now",
  "other", "our", "out", "she", "should", "some", "than", "that", "the", "their", "them",
  "then", "there", "these", "they", "this", "those", "through", "under", "very", "was",
  "were", "what", "when", "where", "which", "while", "who", "why", "will", "with", "would",
  "you", "your",
]);

function normalizeToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith("es")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

function tokenizeList(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((term) => !STOP_WORDS.has(term));
}

function shareStem(a: string, b: string): boolean {
  const na = normalizeToken(a);
  const nb = normalizeToken(b);
  if (na === nb) return true;
  if (na.length >= 6 && nb.length >= 6 && na.slice(0, 6) === nb.slice(0, 6)) return true;
  return false;
}

export function getRelevantWebSources(query: string, scope: string, limit = 5): Promise<LearnedWebSource[]> {
  return listLearnedWebSources(scope).then((sources) => rankLearnedWebSources(query, sources, limit));
}

export function rankLearnedWebSources(
  query: string,
  sources: LearnedWebSource[],
  limit = 5,
): LearnedWebSource[] {
  const queryTokens = tokenizeList(query);
  const uniqueQueryTerms = [...new Set(queryTokens)];
  if (!uniqueQueryTerms.length || !sources.length) return [];

  const docs = sources.map((source) => {
    const rawText = `${source.query} ${source.title} ${source.snippet}`.toLowerCase();
    const tokens = tokenizeList(rawText);
    const tf = new Map<string, number>();
    for (const token of tokens) {
      tf.set(token, (tf.get(token) ?? 0) + 1);
    }
    return { source, rawText, tokens, uniqueTokens: [...tf.keys()], tf };
  });

  // Document frequency across saved sources for IDF weighting.
  const df = new Map<string, number>();
  for (const term of uniqueQueryTerms) {
    let count = 0;
    for (const doc of docs) {
      if (doc.tf.has(term) || doc.uniqueTokens.some((tok) => shareStem(term, tok))) {
        count += 1;
      }
    }
    df.set(term, count);
  }

  const totalDocs = docs.length;
  const k1 = 1.2;

  // Build consecutive query bigrams for exact multi-word phrase boosts.
  const bigrams: string[] = [];
  for (let i = 0; i + 1 < queryTokens.length; i += 1) {
    bigrams.push(`${queryTokens[i]} ${queryTokens[i + 1]}`);
  }

  return docs
    .map((doc) => {
      let score = 0;
      for (const term of uniqueQueryTerms) {
        const docFreq = df.get(term) ?? 0;
        const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
        const exactTf = doc.tf.get(term) ?? 0;
        if (exactTf > 0) {
          const tfNorm = (exactTf * (k1 + 1)) / (exactTf + k1);
          score += idf * tfNorm;
        } else {
          // Morphological / 6-char stem fallback
          const stemMatch = doc.uniqueTokens.some((tok) => shareStem(term, tok));
          if (stemMatch) {
            score += idf * 0.5;
          }
        }
      }

      if (score > 0 && bigrams.length > 0) {
        for (const phrase of bigrams) {
          if (doc.rawText.includes(phrase)) {
            score += 0.5;
          }
        }
      }

      // Snap floating-point near-ties so recency breaks equal-relevance ties deterministically.
      const roundedScore = Math.round(score * 1e9) / 1e9;
      return { source: doc.source, score: roundedScore };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.source.learnedAt.localeCompare(a.source.learnedAt))
    .slice(0, limit)
    .map(({ source }) => source);
}

export function formatLearnedWebContext(sources: LearnedWebSource[], maxChars = 3600): string {
  const chunks: string[] = [];
  let used = 0;

  for (let i = 0; i < sources.length; i += 1) {
    const source = sources[i];
    const header = `[${i + 1}] ${source.title} — ${source.url}\nExcerpt: `;
    const remaining = maxChars - used - header.length - 2;
    if (remaining <= 40) break;

    const snippet =
      source.snippet.length <= remaining
        ? source.snippet
        : `${source.snippet.slice(0, remaining - 1).trimEnd()}…`;
    const entry = `${header}${snippet}`;
    chunks.push(entry);
    used += entry.length + 2;
  }

  return chunks.join("\n\n");
}

export async function deleteLearnedWebSource(id: string, scope: string): Promise<void> {
  const db = await openKnowledgeDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);
      request.onsuccess = () => {
        const source = request.result as LearnedWebSource | undefined;
        if (source?.scope === scope) store.delete(id);
      };
      request.onerror = () => reject(request.error ?? new Error("Could not find saved web knowledge."));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete web knowledge."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Deleting web knowledge was cancelled."));
    });
  } finally {
    db.close();
  }
}