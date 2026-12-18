import { describe, expect, it } from "vitest";
import {
  ANUBIS_THESAURUS,
  buildLexiconConstellation,
  LEXICON_STATS,
  SPHINX_THESAURUS,
  graphemesToPhonemes,
  lookupAnubis,
  lookupSphinx,
} from "./caduceusLexicon";

const ARPABET = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)[0-2]$|^(B|CH|D|DH|F|G|HH|JH|K|L|M|N|NG|P|R|S|SH|T|TH|V|W|Y|Z|ZH)$/;

describe("caduceusLexicon", () => {
  it("ships a full thesaurus, not a pocket glossary", () => {
    expect(LEXICON_STATS.sphinxWords).toBeGreaterThanOrEqual(100);
    expect(LEXICON_STATS.anubisWords).toBeGreaterThanOrEqual(70);
  });

  it("includes general reasoning and computing vocabulary", () => {
    expect(lookupSphinx("computer").synonyms).toContain("processor");
    expect(lookupSphinx("evidence").synonyms).toContain("proof");
    expect(lookupSphinx("logic").synonyms).toContain("inference");
    expect(lookupSphinx("technology").phonemes).toContain("JH");
  });

  it("builds a stable local constellation from lexicon relation rings", () => {
    const first = buildLexiconConstellation("wisdom");
    expect(buildLexiconConstellation("wisdom")).toEqual(first);
    expect(first.nodes[0].word).toBe("wisdom");
    expect(first.edges.some((edge) => edge.relation === "synonym")).toBe(true);
    expect(first.edges.length).toBeLessThanOrEqual(8);
  });

  it("keeps every hand-set entry ARPABET-shaped with a synonym/antonym ring", () => {
    for (const [word, e] of Object.entries(SPHINX_THESAURUS)) {
      expect(e.phonemes.length, word).toBeGreaterThan(0);
      for (const p of e.phonemes) expect(p, `${word}:${p}`).toMatch(ARPABET);
      expect(e.synonyms.length, word).toBeGreaterThan(0);
    }
    for (const [word, e] of Object.entries(ANUBIS_THESAURUS)) {
      expect(e.phonemes.length, word).toBeGreaterThan(0);
      for (const p of e.phonemes) expect(p, `${word}:${p}`).toMatch(ARPABET);
      expect(e.antonyms.length, word).toBeGreaterThan(0);
    }
  });

  it("g2p gives unknown words real phonemes, never raw letters", () => {
    const zk = graphemesToPhonemes("zksync");
    expect(zk.length).toBeGreaterThan(2);
    for (const p of zk) expect(p).toMatch(ARPABET);
    // digraphs resolve as sounds
    expect(graphemesToPhonemes("chain")).toContain("CH");
    expect(graphemesToPhonemes("wraith")).toContain("TH");
    expect(graphemesToPhonemes("king")).toContain("NG");
    // soft c/g
    expect(graphemesToPhonemes("cipher")[0]).toBe("S");
    expect(graphemesToPhonemes("gem")[0]).toBe("JH");
    // first vowel takes primary stress
    const stressed = graphemesToPhonemes("lattice").filter((p) => /1$/.test(p));
    expect(stressed.length).toBe(1);
  });

  it("g2p is deterministic and total", () => {
    expect(graphemesToPhonemes("wuruu")).toEqual(graphemesToPhonemes("wuruu"));
    expect(graphemesToPhonemes("")).toEqual(["AH0"]);
    expect(graphemesToPhonemes("123!?")).toEqual(["AH0"]);
  });

  it("stems plurals and -ing back onto lexicon hits", () => {
    expect(lookupSphinx("dragons")).toBe(SPHINX_THESAURUS.dragon);
    expect(lookupSphinx("mining")).toBe(SPHINX_THESAURUS.mine);
    expect(lookupAnubis("storms")).toBe(ANUBIS_THESAURUS.storm);
  });

  it("falls back to g2p for words outside the thesaurus", () => {
    const e = lookupSphinx("zksync");
    expect(e.synonyms).toEqual(["zksync"]);
    for (const p of e.phonemes) expect(p).toMatch(ARPABET);
  });
});
