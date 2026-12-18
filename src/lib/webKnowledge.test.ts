import { describe, expect, it } from "vitest";
import {
  formatLearnedWebContext,
  rankLearnedWebSources,
  type LearnedWebSource,
} from "@/lib/webKnowledge";

const sources: LearnedWebSource[] = [
  {
    id: "source-1",
    title: "Post-quantum cryptography overview",
    url: "https://example.com/pqc",
    snippet: "An introduction to lattice-based cryptographic schemes.",
    query: "post-quantum cryptography",
    scope: "local",
    learnedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "source-2",
    title: "Ocean temperatures",
    url: "https://example.com/ocean",
    snippet: "A report on current sea temperatures.",
    query: "ocean climate",
    scope: "local",
    learnedAt: "2026-01-02T00:00:00.000Z",
  },
];

describe("rankLearnedWebSources", () => {
  it("returns only saved sources relevant to the current query", () => {
    expect(rankLearnedWebSources("lattice cryptography", sources).map((source) => source.id)).toEqual(["source-1"]);
  });

  it("uses recency to break relevance ties and honors the result limit", () => {
    const ranked = rankLearnedWebSources("report overview", sources, 1);

    expect(ranked).toHaveLength(1);
    expect(ranked[0].id).toBe("source-2");
  });

  it("filters stop words and matches morphological stems", () => {
    expect(rankLearnedWebSources("how about what those are", sources)).toEqual([]);

    const stemMatched = rankLearnedWebSources("what are cryptographic schemes", sources);
    expect(stemMatched.map((source) => source.id)).toEqual(["source-1"]);
  });

  it("prefers exact multi-word phrases and rare IDF terms", () => {
    const corpus: LearnedWebSource[] = [
      ...sources,
      {
        id: "source-3",
        title: "General sea currents",
        url: "https://example.com/currents",
        snippet: "Sea level measurements and ocean currents.",
        query: "sea currents",
        scope: "local",
        learnedAt: "2026-01-03T00:00:00.000Z",
      },
    ];
    // "ocean temperatures" appears as an exact bigram in source-2 even though source-3 is newer.
    const ranked = rankLearnedWebSources("ocean temperatures", corpus, 2);
    expect(ranked[0].id).toBe("source-2");
  });

  it("formats bounded web context within the character budget", () => {
    const longSources: LearnedWebSource[] = [
      {
        ...sources[0],
        snippet: "A".repeat(500),
      },
      sources[1],
    ];
    const formatted = formatLearnedWebContext(longSources, 220);
    expect(formatted.length).toBeLessThanOrEqual(220);
    expect(formatted).toContain("[1] Post-quantum cryptography overview");
    expect(formatted).toContain("…");
  });
});