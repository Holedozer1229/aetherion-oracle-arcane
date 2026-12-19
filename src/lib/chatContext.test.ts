import { describe, expect, it } from "vitest";
import { selectConversationContext } from "../../supabase/functions/_shared/chatContext";

describe("selectConversationContext", () => {
  it("keeps recent messages and retrieves matching older context from a long transcript", () => {
    const messages = [
      { role: "user" as const, content: "Remember that my project uses a cedar database." },
      { role: "assistant" as const, content: "I will keep the cedar database detail in mind." },
      ...Array.from({ length: 24 }, (_, index) => ({
        role: index % 2 === 0 ? "user" as const : "assistant" as const,
        content: `Unrelated conversation turn ${index}.`,
      })),
      { role: "user" as const, content: "Which database did I choose?" },
    ];

    const selected = selectConversationContext(messages, "Which database did I choose?");

    expect(selected[0].content).toContain("cedar database");
    expect(selected.at(-1)?.content).toBe("Which database did I choose?");
    expect(selected.length).toBeLessThan(messages.length);
  });

  it("respects the context budget while preserving the newest request", () => {
    const messages = [
      { role: "user" as const, content: "old fact" },
      { role: "assistant" as const, content: "x".repeat(30) },
      { role: "user" as const, content: "latest question" },
    ];

    const selected = selectConversationContext(messages, "old fact", { maxChars: 20, recentMessages: 1 });

    expect(selected).toEqual([{ role: "user", content: "latest question" }]);
  });
});