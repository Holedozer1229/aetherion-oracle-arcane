import { describe, expect, it } from "vitest";
import {
  buildEmbedSnippet,
  buyUruuShareUrl,
  embedLatticeUrl,
  latticeShareUrl,
} from "./curveShare";

describe("curveShare", () => {
  it("builds lattice and buy links with ref", () => {
    expect(latticeShareUrl("https://aetherion-oracle.com", "ABC123")).toBe(
      "https://aetherion-oracle.com/token/lattice?ref=ABC123",
    );
    expect(buyUruuShareUrl("https://aetherion-oracle.com", "ABC123")).toBe(
      "https://aetherion-oracle.com/buy/uruu?ref=ABC123",
    );
  });

  it("builds embed url and iframe snippet", () => {
    const url = embedLatticeUrl("https://aetherion-oracle.com", "XYZ");
    expect(url).toContain("/embed/lattice?ref=XYZ");
    const snippet = buildEmbedSnippet(url);
    expect(snippet).toContain("<iframe");
    expect(snippet).toContain(url);
  });
});
