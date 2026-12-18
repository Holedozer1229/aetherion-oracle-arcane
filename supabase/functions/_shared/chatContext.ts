export interface ChatContextMessage {
  role: "user" | "assistant";
  content: string;
}

const STOP_WORDS = new Set([
  "about", "after", "again", "also", "because", "been", "before", "being", "between", "could",
  "does", "doing", "from", "have", "into", "just", "more", "most", "other", "should", "some",
  "than", "that", "their", "them", "then", "there", "these", "they", "this", "those", "through",
  "under", "very", "what", "when", "where", "which", "while", "with", "would", "your",
]);

function terms(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((term) => !STOP_WORDS.has(term)),
  );
}

function relevance(content: string, queryTerms: Set<string>): number {
  if (!queryTerms.size) return 0;
  const contentTerms = terms(content);
  let matches = 0;
  for (const term of queryTerms) {
    if (contentTerms.has(term)) matches += 1;
  }
  return matches / Math.sqrt(queryTerms.size);
}

/**
 * Selects recent turns and relevant older excerpts from the complete transcript.
 * The transcript stays intact in storage; only the prompt sent to a model is bounded.
 */
export function selectConversationContext(
  messages: ChatContextMessage[],
  query: string,
  options: { maxChars?: number; recentMessages?: number; maxRetrieved?: number } = {},
): ChatContextMessage[] {
  const maxChars = options.maxChars ?? 32_000;
  const recentMessages = options.recentMessages ?? 16;
  const maxRetrieved = options.maxRetrieved ?? 12;
  const valid = messages.filter((message) =>
    (message.role === "user" || message.role === "assistant") && typeof message.content === "string" && message.content.length > 0,
  );
  if (!valid.length) return [];

  const recentStart = Math.max(0, valid.length - recentMessages);
  const selected = new Set<number>();
  let usedChars = 0;

  // Keep the latest consecutive turns first, including the current user request.
  for (let index = valid.length - 1; index >= recentStart; index -= 1) {
    const message = valid[index];
    if (usedChars + message.content.length > maxChars && selected.size > 0) break;
    selected.add(index);
    usedChars += message.content.length;
  }

  const queryTerms = terms(query);
  if (queryTerms.size && usedChars < maxChars) {
    const older = valid
      .slice(0, recentStart)
      .map((message, index) => ({ index, score: relevance(message.content, queryTerms), length: message.content.length }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score || right.index - left.index)
      .slice(0, maxRetrieved);

    for (const item of older) {
      if (usedChars + item.length > maxChars) continue;
      selected.add(item.index);
      usedChars += item.length;
    }
  }

  return [...selected].sort((left, right) => left - right).map((index) => valid[index]);
}