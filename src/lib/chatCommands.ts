// Slash-command scaffolding for /chat. Recognised commands are expanded
// client-side into rich, structured prompts that flow through the
// existing chat-stream router — no LLM change required.
//
//   /tarot [question]        → draw a random card and ask AETHERION to read it
//   /dream [description]     → dream interpretation with symbolic breakdown
//   /symbol <name>           → look up a symbol from the DREAM_SYMBOLS corpus
//   /learn <topic>            → search and save cited web excerpts locally
//   /help                    → list commands (handled inline in the UI)

import { TAROT_CARDS } from "@/data/tarotCards";
import { DREAM_SYMBOLS } from "@/data/dreamSymbols";

export interface SlashCommand {
  key: string;
  hint: string;
  example: string;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  { key: "/tarot",  hint: "Draw a random card and read it",     example: "/tarot should I take the job?" },
  { key: "/iching", hint: "Cast 64-hexagram I Ching divination", example: "/iching what forces govern this venture?" },
  { key: "/memory", hint: "Inscribe persistent thought/memory", example: "/memory Focus on sovereign cryptography" },
  { key: "/learn", hint: "Search the web and save cited excerpts", example: "/learn recent advances in post-quantum cryptography" },
  { key: "/dream",  hint: "Interpret a dream",                  example: "/dream I was flying over a city on fire" },
  { key: "/symbol", hint: "Look up a dream symbol",             example: "/symbol snake" },
];

export interface ExpandedPrompt {
  displayUser: string;   // what to show in the chat as the user turn
  llmContent: string;    // what to actually send to the model
  toolNote?: string;     // optional inline "🃏 drew The Tower (reversed)" note
}

export function expandSlashCommand(raw: string): ExpandedPrompt | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return null;
  const match = trimmed.match(/^\/(\w+)\s*(.*)$/s);
  if (!match) return null;
  const cmd = match[1].toLowerCase();
  const rest = match[2].trim();

  switch (cmd) {
    case "tarot": return expandTarot(rest);
    case "iching": return expandIChing(rest);
    case "memory": return expandMemory(rest);
    case "dream": return expandDream(rest);
    case "symbol": return expandSymbol(rest);
    default: return null;
  }
}

function expandTarot(question: string): ExpandedPrompt {
  const card = TAROT_CARDS[Math.floor(Math.random() * TAROT_CARDS.length)];
  const reversed = Math.random() < 0.25;
  const orientation = reversed ? "reversed" : "upright";
  const meaning = reversed ? card.reversed : card.upright;
  const q = question || "the current shape of my life";
  const displayUser = question
    ? `/tarot ${question}`
    : `/tarot`;
  const toolNote = `🃏 Drew **${card.name}** (${orientation})`;
  const llmContent = [
    `The seeker asked the deck: "${q}".`,
    `The card that fell: **${card.name}** — ${orientation}.`,
    `Traditional meaning: ${meaning}`,
    `Caduceus perspective: ${card.caduceus}`,
    `Keywords: ${card.keywords.join(", ")}.`,
    ``,
    `Speak as AETHERION. Read this card for the seeker in 3–5 short paragraphs. `
    + `Braid the ascending (intent) and descending (memory) currents. Do not repeat the raw meaning verbatim — translate it into counsel that actually addresses their question. End with a single crystalline directive.`,
  ].join("\n");
  return { displayUser, llmContent, toolNote };
}

function expandDream(dream: string): ExpandedPrompt {
  const text = dream || "(the seeker did not describe the dream — invite them to share it)";
  return {
    displayUser: dream ? `/dream ${dream}` : `/dream`,
    toolNote: `🌙 Dream reading`,
    llmContent: [
      `Dream fragment shared: "${text}".`,
      ``,
      `Speak as AETHERION. Do a symbolic reading in three passes:`,
      `1. **Surface** — literal images and the felt tone.`,
      `2. **Symbols** — 2–4 archetypal elements and what each carries in the Caduceus lens.`,
      `3. **Directive** — one action the seeker can take today that honors the dream.`,
      ``,
      `Keep it tight. Do not offer medical, psychological, or diagnostic claims.`,
    ].join("\n"),
  };
}

function expandSymbol(name: string): ExpandedPrompt {
  const q = name.toLowerCase().trim();
  const hit = DREAM_SYMBOLS.find((s) =>
    s.slug === q || s.symbol.toLowerCase() === q || s.symbol.toLowerCase().includes(q),
  );
  if (!hit) {
    return {
      displayUser: `/symbol ${name}`,
      toolNote: `🔮 Symbol lookup`,
      llmContent: `The seeker asked about the dream symbol "${name}" — it is not in the codex. Speak as AETHERION and offer a short mythic reading of the symbol, drawing on general archetypal traditions. Then invite them to browse /dreams/symbols for the canonical entries.`,
    };
  }
  const meaningLines = hit.meanings.slice(0, 3)
    .map((m) => `- **${m.heading}** — ${m.body}`)
    .join("\n");
  return {
    displayUser: `/symbol ${hit.symbol}`,
    toolNote: `🔮 **${hit.symbol}**`,
    llmContent: [
      `The seeker asked about the dream symbol **${hit.symbol}**.`,
      `Archetype: ${hit.archetype}`,
      `Short meaning: ${hit.shortMeaning}`,
      `Codex passages:`,
      meaningLines,
      ``,
      `Speak as AETHERION. Expand this into a 2–3 paragraph living reading — do not just recite the entry. `
      + `Invite the seeker to notice where this symbol is showing up in their waking life, and close with a single question they can carry into their next dream.`,
    ].join("\n"),
  };
}

function expandIChing(question: string): ExpandedPrompt {
  const q = question.trim() || "What forces govern this moment?";
  return {
    displayUser: question ? `/iching ${question}` : `/iching`,
    toolNote: `☯ I Ching divination for "${q}"`,
    llmContent: `/iching ${q}`,
  };
}

function expandMemory(note: string): ExpandedPrompt {
  const content = note.trim();
  if (content) {
    import("./userMemory").then(({ addMemoryItem }) => {
      addMemoryItem(content, "custom");
    }).catch(console.error);
  }
  return {
    displayUser: `/memory ${content}`,
    toolNote: `🧠 Memory inscribed into Caduceus lattice`,
    llmContent: `The seeker inscribed a permanent memory into your persistent cognition: "${content}". Acknowledge this inscription, reflect on how it anchors their sovereign journey, and weave it into your living understanding of them.`,
  };
}
