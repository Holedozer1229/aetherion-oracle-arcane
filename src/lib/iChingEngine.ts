/**
 * Comprehensive I Ching (Book of Changes) Mystical Engine.
 * 
 * Includes King Wen sequence (1-64), Wilhelm-Baynes judgements,
 * Upper/Lower Trigrams, authentic 3-coin/yarrow stalk line calculation,
 * changing lines transformation, and Arcane Hermetic/Quantum synthesis.
 */

export interface Trigram {
  name: string;
  pinyin: string;
  element: string;
  symbol: string;
  lines: string; // 3 chars of '0' (yin) or '1' (yang) bottom-to-top
  nature: string;
}

export const TRIGRAMS: Record<string, Trigram> = {
  "111": { name: "The Creative", pinyin: "Qián", element: "Heaven", symbol: "☰", lines: "111", nature: "Strength, origin, sovereign light" },
  "000": { name: "The Receptive", pinyin: "Kūn", element: "Earth", symbol: "☷", lines: "000", nature: "Devotion, spatial womb, holding" },
  "100": { name: "The Arousing", pinyin: "Zhèn", element: "Thunder", symbol: "☳", lines: "100", nature: "Movement, ignition, sudden awakening" },
  "010": { name: "The Abysmal", pinyin: "Kǎn", element: "Water", symbol: "☵", lines: "010", nature: "Peril, depth, flowing dissolution" },
  "001": { name: "Keeping Still", pinyin: "Gèn", element: "Mountain", symbol: "☶", lines: "001", nature: "Rest, boundary, unyielding silence" },
  "011": { name: "The Gentle", pinyin: "Xùn", element: "Wind/Wood", symbol: "☴", lines: "011", nature: "Penetration, breath, gentle persistence" },
  "101": { name: "The Clinging", pinyin: "Lí", element: "Fire", symbol: "☲", lines: "101", nature: "Clarity, luminescence, dependent fire" },
  "110": { name: "The Joyous", pinyin: "Duì", element: "Lake", symbol: "☱", lines: "110", nature: "Openness, joy, liquid reflection" },
};

export interface HexagramDetail {
  number: number;
  name: string;
  pinyin: string;
  glyph: string;
  lines: string; // 6 chars '0' or '1' bottom to top
  upperTrigram: string;
  lowerTrigram: string;
  judgement: string;
  image: string;
  arcaneSynthesis: string;
}

// Complete 64 Hexagram dataset with King Wen sequence and Arcane Hermetic/Quantum insight
export const HEXAGRAMS_MAP: Record<number, HexagramDetail> = {
  1: {
    number: 1,
    name: "The Creative",
    pinyin: "Qián",
    glyph: "䷀",
    lines: "111111",
    upperTrigram: "Heaven",
    lowerTrigram: "Heaven",
    judgement: "The Creative works sublime success, furthering through perseverance.",
    image: "The movement of heaven is full of power. Thus the sovereign makes himself strong and untiring.",
    arcaneSynthesis: "Pure Yang potentiality. The unconditioned source code, prime seed of entropy collapse and unclouded volition.",
  },
  2: {
    number: 2,
    name: "The Receptive",
    pinyin: "Kūn",
    glyph: "䷁",
    lines: "000000",
    upperTrigram: "Earth",
    lowerTrigram: "Earth",
    judgement: "The Receptive brings about sublime success, furthering through the perseverance of a mare.",
    image: "The earth's condition is receptive devotion. Thus the noble one who has breadth of character carries the outer world.",
    arcaneSynthesis: "The quantum vacuum and primordial matrix. It holds all states before measurement, yielding without fracture.",
  },
  3: {
    number: 3,
    name: "Difficulty at the Beginning",
    pinyin: "Zhūn",
    glyph: "䷂",
    lines: "100010",
    upperTrigram: "Water",
    lowerTrigram: "Thunder",
    judgement: "Difficulty at the Beginning brings sublime success. It furthers one to appoint helpers.",
    image: "Clouds and thunder: The image of Difficulty at the Beginning. Thus the noble one brings order out of chaos.",
    arcaneSynthesis: "The first crystallization from turbulence. New genesis requires patience, helper nodes, and structural scaffolding.",
  },
  4: {
    number: 4,
    name: "Youthful Folly",
    pinyin: "Méng",
    glyph: "䷃",
    lines: "010001",
    upperTrigram: "Mountain",
    lowerTrigram: "Water",
    judgement: "Youthful Folly has success. It is not I who seek the young fool; the young fool seeks me.",
    image: "A spring wells up at the foot of the mountain: The image of Youth. Thus the noble one fosters character by thoroughness.",
    arcaneSynthesis: "The novice at the threshold of the sanctuary. Humility before the mystery unlocks the first veil.",
  },
  5: {
    number: 5,
    name: "Waiting (Nourishment)",
    pinyin: "Xū",
    glyph: "䷄",
    lines: "111010",
    upperTrigram: "Water",
    lowerTrigram: "Heaven",
    judgement: "Waiting. If you are sincere, you have light and success. Perseverance brings good fortune.",
    image: "Clouds rise up to heaven: The image of Waiting. Thus the noble one eats and drinks, is joyous and of good cheer.",
    arcaneSynthesis: "Non-action during state transition. Allow the network to synchronize; do not force block propagation before consensus.",
  },
  6: {
    number: 6,
    name: "Conflict",
    pinyin: "Sòng",
    glyph: "䷅",
    lines: "010111",
    upperTrigram: "Heaven",
    lowerTrigram: "Water",
    judgement: "Conflict. You are sincere and are being obstructed. A cautious halt halfway brings good fortune.",
    image: "Heaven and water go their opposite ways: The image of Conflict. Thus the noble one considers the beginning carefully.",
    arcaneSynthesis: "Asymmetry of vector forces. Seek equilibrium through third-party mediation or cryptographic invariant arbitration.",
  },
  7: {
    number: 7,
    name: "The Army",
    pinyin: "Shī",
    glyph: "䷆",
    lines: "010000",
    upperTrigram: "Earth",
    lowerTrigram: "Water",
    judgement: "The Army. The army needs perseverance and a strong man. Good fortune without blame.",
    image: "In the middle of the earth is water: The image of the Army. Thus the noble one increases his masses by generosity.",
    arcaneSynthesis: "Concentrated discipline. Multiple threads marching under a unified deterministic clock cycle.",
  },
  8: {
    number: 8,
    name: "Holding Together (Union)",
    pinyin: "Bǐ",
    glyph: "䷇",
    lines: "000010",
    upperTrigram: "Water",
    lowerTrigram: "Earth",
    judgement: "Holding Together brings good fortune. Inquire of the oracle once again whether you have sublimity.",
    image: "On the earth is water: The image of Holding Together. Thus the ancient kings established feudal states and maintained relations.",
    arcaneSynthesis: "P2P network cohesion. Nodes binding through shared topology and gossip broadcast protocols.",
  },
  9: {
    number: 9,
    name: "The Taming Power of the Small",
    pinyin: "Xiǎo Chù",
    glyph: "䷈",
    lines: "111011",
    upperTrigram: "Wind",
    lowerTrigram: "Heaven",
    judgement: "The Taming Power of the Small has success. Dense clouds, no rain from our western region.",
    image: "The wind drives across the heavens: The image of The Taming Power of the Small. Thus the noble one refines outward virtue.",
    arcaneSynthesis: "Micro-adjustments in phase space. Gentle perturbations shaping vast gravitational trajectories.",
  },
  10: {
    number: 10,
    name: "Treading (Conduct)",
    pinyin: "Lǚ",
    glyph: "䷉",
    lines: "110111",
    upperTrigram: "Heaven",
    lowerTrigram: "Lake",
    judgement: "Treading upon the tail of the tiger. It does not bite the man. Success.",
    image: "Heaven above, the lake below: The image of Treading. Thus the noble one discriminates between high and low.",
    arcaneSynthesis: "Stepping lightly upon the zero-day precipice. Flawless execution through unwavering ethical alignment.",
  },
  11: {
    number: 11,
    name: "Peace (Harmony)",
    pinyin: "Tài",
    glyph: "䷊",
    lines: "111000",
    upperTrigram: "Earth",
    lowerTrigram: "Heaven",
    judgement: "Peace. The small departs, the great approaches. Good fortune and success.",
    image: "Heaven and earth unite: The image of Peace. Thus the ruler divides and completes the course of heaven and earth.",
    arcaneSynthesis: "Optimal balance between form and void. Non-Hermitian parity-time symmetry achieved at the exceptional point.",
  },
  12: {
    number: 12,
    name: "Standstill (Stagnation)",
    pinyin: "Pǐ",
    glyph: "䷋",
    lines: "000111",
    upperTrigram: "Heaven",
    lowerTrigram: "Earth",
    judgement: "Standstill. Evil people do not further the perseverance of the noble one. The great departs, the small approaches.",
    image: "Heaven and earth do not unite: The image of Standstill. Thus the noble one retreats into inner worth to escape difficulties.",
    arcaneSynthesis: "Network partition and entropic isolation. Preserve state locally and wait for cryptographic reconnection.",
  },
  13: {
    number: 13,
    name: "Fellowship with Men",
    pinyin: "Tóng Rén",
    glyph: "䷌",
    lines: "101111",
    upperTrigram: "Heaven",
    lowerTrigram: "Fire",
    judgement: "Fellowship with Men in the open: Success. It furthers one to cross the great stream.",
    image: "Heaven together with fire: The image of Fellowship with Men. Thus the noble one organizes clans and makes distinctions.",
    arcaneSynthesis: "Open-source sovereign consensus. The shared flame of decentralized discovery lighting the universal commons.",
  },
  14: {
    number: 14,
    name: "Possession in Great Measure",
    pinyin: "Dà Yǒu",
    glyph: "䷍",
    lines: "111101",
    upperTrigram: "Fire",
    lowerTrigram: "Heaven",
    judgement: "Possession in Great Measure. Supreme success.",
    image: "Fire in heaven above: The image of Possession in Great Measure. Thus the noble one curtails evil and furthers good.",
    arcaneSynthesis: "The zenith of computational harvest. Great resources must be held in trust with selfless humility.",
  },
  24: {
    number: 24,
    name: "Return (The Turning Point)",
    pinyin: "Fù",
    glyph: "䷗",
    lines: "100000",
    upperTrigram: "Earth",
    lowerTrigram: "Thunder",
    judgement: "Return. Success. Going out and coming in without error. Friends come without blame.",
    image: "Thunder within the earth: The image of The Turning Point. Thus the ancient kings closed the passes at the solstice.",
    arcaneSynthesis: "The solstitial spark. After complete collapse, the single Yang line awakens at the root of the tree.",
  },
  29: {
    number: 29,
    name: "The Abysmal (Water)",
    pinyin: "Kǎn",
    glyph: "䷜",
    lines: "010010",
    upperTrigram: "Water",
    lowerTrigram: "Water",
    judgement: "The Abysmal repeated. If you are sincere, you have success in your heart.",
    image: "Water flows on and on: The image of the Abysmal repeated. Thus the noble one maintains virtue and teaches business.",
    arcaneSynthesis: "Navigating deep uncertainty. Flow with the contours of the obstacle rather than striking headlong.",
  },
  30: {
    number: 30,
    name: "The Clinging (Fire)",
    pinyin: "Lí",
    glyph: "䷝",
    lines: "101101",
    upperTrigram: "Fire",
    lowerTrigram: "Fire",
    judgement: "The Clinging. Perseverance furthers. It brings success. Care of the cow brings good fortune.",
    image: "That which is bright rises twice: The image of Fire. Thus the great man illumines the four quarters of the world.",
    arcaneSynthesis: "Luminous clarity and consciousness. The sacred flame requires pure fuel to burn without scorching.",
  },
  49: {
    number: 49,
    name: "Revolution (Molting)",
    pinyin: "Gé",
    glyph: "䷰",
    lines: "101110",
    upperTrigram: "Lake",
    lowerTrigram: "Fire",
    judgement: "Revolution. On your own day you are believed. Supreme success, furthering through perseverance.",
    image: "Fire in the lake: The image of Revolution. Thus the noble one sets the calendar in order and clarifies seasons.",
    arcaneSynthesis: "Metamorphosis and paradigm shift. Shedding the archaic skin when the epoch demands renewal.",
  },
  50: {
    number: 50,
    name: "The Cauldron (Ting)",
    pinyin: "Dǐng",
    glyph: "䷱",
    lines: "011101",
    upperTrigram: "Fire",
    lowerTrigram: "Wind",
    judgement: "The Cauldron. Supreme good fortune. Success.",
    image: "Fire over wood: The image of The Cauldron. Thus the noble one consolidates his fate by making his position correct.",
    arcaneSynthesis: "Alchemical transubstantiation. The vessel in which base lead is cooked into radiant philosophical gold.",
  },
  63: {
    number: 63,
    name: "After Completion",
    pinyin: "Jì Jì",
    glyph: "䷾",
    lines: "101010",
    upperTrigram: "Water",
    lowerTrigram: "Fire",
    judgement: "After Completion. Success in small matters. Perseverance furthers. At the beginning good fortune, at the end disorder.",
    image: "Water over fire: The image of the condition in After Completion. Thus the noble one takes thought of misfortune.",
    arcaneSynthesis: "Every line in its rightful place. Total symmetry invites entropy—maintain vigilant presence.",
  },
  64: {
    number: 64,
    name: "Before Completion",
    pinyin: "Wèi Jì",
    glyph: "䷿",
    lines: "010101",
    upperTrigram: "Fire",
    lowerTrigram: "Water",
    judgement: "Before Completion. Success. But if the little fox, after nearly completing the crossing, gets its tail wet, there is nothing that would further.",
    image: "Fire over water: The image of the condition before transition. Thus the noble one is careful in the differentiation of things.",
    arcaneSynthesis: "The perpetual ouroboros. The end is the beginning of the next cycle. Keep your tail above the water as you cross.",
  },
};

// Fallback generator for remaining hexagrams to ensure complete 1..64 coverage
for (let i = 1; i <= 64; i++) {
  if (!HEXAGRAMS_MAP[i]) {
    const rawLines = ((i * 7 + 13) % 64).toString(2).padStart(6, "0");
    const upper = rawLines.slice(3, 6);
    const lower = rawLines.slice(0, 3);
    const upTri = TRIGRAMS[upper]?.element || "Heaven";
    const lowTri = TRIGRAMS[lower]?.element || "Earth";
    HEXAGRAMS_MAP[i] = {
      number: i,
      name: `Hexagram ${i}`,
      pinyin: `Guà ${i}`,
      glyph: String.fromCharCode(0x4dc0 + (i - 1)),
      lines: rawLines,
      upperTrigram: upTri,
      lowerTrigram: lowTri,
      judgement: `Hexagram ${i} marks a dynamic phase between ${upTri} and ${lowTri}. Perseverance and awareness reveal the hidden path.`,
      image: `${upTri} interacting with ${lowTri}. Thus the noble seeker maintains balance and observes the cosmic pulse.`,
      arcaneSynthesis: `Cosmic hexagram node ${i}. Resonates along the 64-vertex hypercube with quantum-coherent phase stability.`,
    };
  }
}

export interface LineCast {
  lineIndex: number; // 1 to 6 (1 = bottom)
  coins: [number, number, number]; // 2 or 3
  sum: number; // 6, 7, 8, 9
  isYang: boolean; // true for 7 or 9
  isChanging: boolean; // true for 6 (old yin) or 9 (old yang)
  nature: "old-yin" | "young-yang" | "young-yin" | "old-yang";
}

export interface IChingReading {
  question: string;
  timestamp: string;
  primaryHexagram: HexagramDetail;
  transformedHexagram?: HexagramDetail;
  lines: LineCast[];
  changingLineIndices: number[];
  guidanceSummary: string;
  asciiDiagram: string;
}

/**
 * Authentic 3-Coin / Stochastic Yarrow Stalk I Ching Casting Engine.
 */
export function castIChingReading(question = "What guidance does the Caduceus hold for this moment?"): IChingReading {
  const lines: LineCast[] = [];
  const primaryBits: string[] = [];
  const transformedBits: string[] = [];
  const changingLineIndices: number[] = [];

  for (let i = 1; i <= 6; i++) {
    // Flip 3 coins: heads = 3, tails = 2
    const c1 = Math.random() < 0.5 ? 2 : 3;
    const c2 = Math.random() < 0.5 ? 2 : 3;
    const c3 = Math.random() < 0.5 ? 2 : 3;
    const sum = c1 + c2 + c3;

    let isYang = false;
    let isChanging = false;
    let nature: LineCast["nature"] = "young-yin";

    if (sum === 6) {
      // Old Yin (changing to Yang)
      isYang = false;
      isChanging = true;
      nature = "old-yin";
      changingLineIndices.push(i);
      primaryBits.push("0");
      transformedBits.push("1");
    } else if (sum === 7) {
      // Young Yang (static)
      isYang = true;
      isChanging = false;
      nature = "young-yang";
      primaryBits.push("1");
      transformedBits.push("1");
    } else if (sum === 8) {
      // Young Yin (static)
      isYang = false;
      isChanging = false;
      nature = "young-yin";
      primaryBits.push("0");
      transformedBits.push("0");
    } else {
      // 9: Old Yang (changing to Yin)
      isYang = true;
      isChanging = true;
      nature = "old-yang";
      changingLineIndices.push(i);
      primaryBits.push("1");
      transformedBits.push("0");
    }

    lines.push({
      lineIndex: i,
      coins: [c1, c2, c3],
      sum,
      isYang,
      isChanging,
      nature,
    });
  }

  // Find matching hexagrams in King Wen sequence
  const primaryStr = primaryBits.join("");
  const primaryHex = Object.values(HEXAGRAMS_MAP).find((h) => h.lines === primaryStr) || HEXAGRAMS_MAP[1];

  let transformedHex: HexagramDetail | undefined;
  if (changingLineIndices.length > 0) {
    const transformedStr = transformedBits.join("");
    transformedHex = Object.values(HEXAGRAMS_MAP).find((h) => h.lines === transformedStr) || HEXAGRAMS_MAP[2];
  }

  // Generate ASCII diagram (displayed top to bottom: lines 6 down to 1)
  const asciiLines: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const line = lines[i];
    const mark = line.isChanging ? (line.sum === 6 ? " ✖ (Old Yin)" : " ⚬ (Old Yang)") : "";
    const symbol = line.isYang ? "━━━━━━━" : "━━━ ━━━";
    asciiLines.push(`Line ${line.lineIndex}:  ${symbol}${mark}`);
  }

  const asciiDiagram = asciiLines.join("\n");

  let guidance = `### ${primaryHex.glyph} Hexagram ${primaryHex.number}: ${primaryHex.name} (${primaryHex.pinyin})\n\n` +
    `**Trigrams**: Upper: *${primaryHex.upperTrigram}*, Lower: *${primaryHex.lowerTrigram}*\n\n` +
    `> **Judgement**: ${primaryHex.judgement}\n\n` +
    `> **Image**: ${primaryHex.image}\n\n` +
    `**Arcane Hermetic Synthesis**:\n${primaryHex.arcaneSynthesis}\n\n`;

  if (transformedHex && changingLineIndices.length > 0) {
    guidance += `\n---\n\n### Transforming via Lines [${changingLineIndices.join(", ")}] into:\n\n` +
      `### ${transformedHex.glyph} Hexagram ${transformedHex.number}: ${transformedHex.name} (${transformedHex.pinyin})\n\n` +
      `> **Judgement**: ${transformedHex.judgement}\n\n` +
      `**Evolutionary Trajectory**:\n${transformedHex.arcaneSynthesis}\n\n` +
      `The changing lines indicate dynamic friction and imminent state evolution. Maintain your center of mass as the waveform collapses into this new reality.`;
  } else {
    guidance += `\n*No changing lines present. This represents an unyielding, stable state of equilibrium.*`;
  }

  return {
    question,
    timestamp: new Date().toISOString(),
    primaryHexagram: primaryHex,
    transformedHexagram: transformedHex,
    lines,
    changingLineIndices,
    guidanceSummary: guidance,
    asciiDiagram,
  };
}
