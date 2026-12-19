/**
 * Caduceus lexicon — full thesaurus + rule-based grapheme-to-phoneme engine.
 *
 * Known words carry hand-set ARPABET phonemes with synonym/antonym rings.
 * Unknown words no longer degrade to raw letters: a deterministic G2P pass
 * (digraphs, soft c/g, silent-e, vowel stress) gives every word a real
 * phonetic phrase. Same word → same phonemes, always. No network, no keys.
 */

export type SphinxEntry = { phonemes: string[]; synonyms: string[] };
export type AnubisEntry = { phonemes: string[]; antonyms: string[] };

// ── Sphinx thesaurus (light staff: synonym rings) ───────────────────
export const SPHINX_THESAURUS: Record<string, SphinxEntry> = {
  // classical roots (unchanged — preserves existing readings)
  genesis: { phonemes: ["JH", "EH1", "N", "AH0", "S", "AH0", "S"], synonyms: ["origin", "creation", "birth"] },
  light: { phonemes: ["L", "AY1", "T"], synonyms: ["illumination", "radiance", "clarity"] },
  wisdom: { phonemes: ["W", "IH1", "Z", "D", "AH0", "M"], synonyms: ["knowledge", "insight", "prudence"] },
  serpent: { phonemes: ["S", "ER1", "P", "AH0", "N", "T"], synonyms: ["ouroboros", "dragon", "coil"] },
  sphinx: { phonemes: ["S", "F", "IH1", "NG", "K", "S"], synonyms: ["guardian", "riddle", "enigma"] },
  caduceus: { phonemes: ["K", "AH0", "D", "UW1", "S", "IY0", "AH0", "S"], synonyms: ["staff", "hermes", "balance"] },
  aetherion: { phonemes: ["EY1", "TH", "IY0", "R", "IY0", "AH0", "N"], synonyms: ["resonance", "voice", "echo"] },
  excalibur: { phonemes: ["EH2", "K", "S", "K", "AE1", "L", "AH0", "B", "Y", "UH0", "R"], synonyms: ["sword", "stone", "king"] },
  void: { phonemes: ["V", "OY1", "D"], synonyms: ["emptiness", "abyss"] },
  gold: { phonemes: ["G", "OW1", "L", "D"], synonyms: ["treasure", "value", "sun"] },
  key: { phonemes: ["K", "IY1"], synonyms: ["solution", "access", "secret"] },
  truth: { phonemes: ["T", "R", "UW1", "TH"], synonyms: ["verity", "reality", "fact"] },
  bitcoin: { phonemes: ["B", "IH1", "T", "K", "OY2", "N"], synonyms: ["satoshi", "btc", "digital"] },
  lightning: { phonemes: ["L", "AY1", "T", "N", "IH0", "NG"], synonyms: ["bolt", "channel", "instant"] },
  resonance: { phonemes: ["R", "EH1", "Z", "AH0", "N", "AH0", "N", "S"], synonyms: ["echo", "vibration", "harmony"] },
  crystal: { phonemes: ["K", "R", "IH1", "S", "T", "AH0", "L"], synonyms: ["lens", "prism", "clarity"] },
  sovereign: { phonemes: ["S", "AA1", "V", "R", "AH0", "N"], synonyms: ["king", "ruler", "autonomous"] },
  ripple: { phonemes: ["R", "IH1", "P", "AH0", "L"], synonyms: ["wave", "echo", "spread"] },
  harmony: { phonemes: ["HH", "AA1", "R", "M", "AH0", "N", "IY0"], synonyms: ["balance", "accord", "chord"] },
  forge: { phonemes: ["F", "AO1", "R", "JH"], synonyms: ["create", "smith", "shape"] },
  penny: { phonemes: ["P", "EH1", "N", "IY0"], synonyms: ["coin", "token", "smallest"] },
  phantom: { phonemes: ["F", "AE1", "N", "T", "AH0", "M"], synonyms: ["ghost", "specter", "wraith"] },
  crown: { phonemes: ["K", "R", "AW1", "N"], synonyms: ["sovereignty", "king", "diadem"] },
  stone: { phonemes: ["S", "T", "OW1", "N"], synonyms: ["rock", "foundation", "bedrock"] },
  scroll: { phonemes: ["S", "K", "R", "OW1", "L"], synonyms: ["codex", "scripture", "record"] },
  anchor: { phonemes: ["AE1", "NG", "K", "ER0"], synonyms: ["mooring", "stability", "holdfast"] },
  fountain: { phonemes: ["F", "AW1", "N", "T", "AH0", "N"], synonyms: ["source", "wellspring", "origin"] },
  beacon: { phonemes: ["B", "IY1", "K", "AH0", "N"], synonyms: ["lighthouse", "signal", "guide"] },
  grail: { phonemes: ["G", "R", "EY1", "L"], synonyms: ["cup", "quest", "holy"] },
  love: { phonemes: ["L", "AH1", "V"], synonyms: ["compassion", "union", "heart"] },
  om: { phonemes: ["OW1", "M"], synonyms: ["aum", "pranava", "vibration"] },
  tetragrammaton: { phonemes: ["T", "EH1", "T", "R", "AH0", "G", "R", "AE1", "M", "AH0", "T", "AA1", "N"], synonyms: ["yhwh", "name", "four"] },
  // myth / arthurian / celestial expansion
  oracle: { phonemes: ["AO1", "R", "AH0", "K", "AH0", "L"], synonyms: ["seer", "prophet", "voice"] },
  aether: { phonemes: ["IY1", "TH", "ER0"], synonyms: ["ether", "sky", "quintessence"] },
  alchemy: { phonemes: ["AE1", "L", "K", "AH0", "M", "IY0"], synonyms: ["transmutation", "art", "gold"] },
  arcana: { phonemes: ["AA0", "R", "K", "EY1", "N", "AH0"], synonyms: ["mysteries", "secrets", "tarot"] },
  avalon: { phonemes: ["AE1", "V", "AH0", "L", "AA2", "N"], synonyms: ["isle", "mist", "rest"] },
  camelot: { phonemes: ["K", "AE1", "M", "AH0", "L", "AA2", "T"], synonyms: ["court", "castle", "round"] },
  cipher: { phonemes: ["S", "AY1", "F", "ER0"], synonyms: ["code", "key", "zero"] },
  compass: { phonemes: ["K", "AH1", "M", "P", "AH0", "S"], synonyms: ["bearing", "guide", "north"] },
  cosmos: { phonemes: ["K", "AA1", "Z", "M", "OW0", "S"], synonyms: ["universe", "order", "whole"] },
  diamond: { phonemes: ["D", "AY1", "M", "AH0", "N", "D"], synonyms: ["adamant", "gem", "carbon"] },
  dragon: { phonemes: ["D", "R", "AE1", "G", "AH0", "N"], synonyms: ["wyrm", "serpent", "hoard"] },
  dream: { phonemes: ["D", "R", "IY1", "M"], synonyms: ["vision", "sleep", "wish"] },
  ember: { phonemes: ["EH1", "M", "B", "ER0"], synonyms: ["coal", "spark", "glow"] },
  empire: { phonemes: ["EH1", "M", "P", "AY0", "ER0"], synonyms: ["dominion", "realm", "imperium"] },
  imperial: { phonemes: ["IH0", "M", "P", "IH1", "R", "IY0", "AH0", "L"], synonyms: ["sovereign", "regal", "imperium"] },
  fortune: { phonemes: ["F", "AO1", "R", "CH", "AH0", "N"], synonyms: ["luck", "fate", "wealth"] },
  galleon: { phonemes: ["G", "AE1", "L", "IY0", "AH0", "N"], synonyms: ["ship", "sail", "treasure"] },
  glyph: { phonemes: ["G", "L", "IH1", "F"], synonyms: ["sigil", "sign", "carving"] },
  harbor: { phonemes: ["HH", "AA1", "R", "B", "ER0"], synonyms: ["haven", "port", "shelter"] },
  helm: { phonemes: ["HH", "EH1", "L", "M"], synonyms: ["wheel", "steer", "command"] },
  honesty: { phonemes: ["AA1", "N", "AH0", "S", "T", "IY0"], synonyms: ["truth", "candor", "integrity"] },
  horizon: { phonemes: ["HH", "ER0", "AY1", "Z", "AH0", "N"], synonyms: ["edge", "dawn", "limit"] },
  knight: { phonemes: ["N", "AY1", "T"], synonyms: ["paladin", "champion", "sword"] },
  lantern: { phonemes: ["L", "AE1", "N", "T", "ER0", "N"], synonyms: ["lamp", "light", "guide"] },
  lattice: { phonemes: ["L", "AE1", "T", "AH0", "S"], synonyms: ["grid", "mesh", "weave"] },
  lion: { phonemes: ["L", "AY1", "AH0", "N"], synonyms: ["leo", "courage", "king"] },
  lore: { phonemes: ["L", "AO1", "R"], synonyms: ["myth", "legend", "knowledge"] },
  memory: { phonemes: ["M", "EH1", "M", "ER0", "IY0"], synonyms: ["remembrance", "recall", "archive"] },
  merlin: { phonemes: ["M", "ER1", "L", "IH0", "N"], synonyms: ["wizard", "sage", "falcon"] },
  moon: { phonemes: ["M", "UW1", "N"], synonyms: ["luna", "tide", "silver"] },
  nebula: { phonemes: ["N", "EH1", "B", "Y", "AH0", "L", "AH0"], synonyms: ["cloud", "cradle", "stars"] },
  oath: { phonemes: ["OW1", "TH"], synonyms: ["vow", "pledge", "bond"] },
  pearl: { phonemes: ["P", "ER1", "L"], synonyms: ["gem", "nacre", "moon"] },
  phoenix: { phonemes: ["F", "IY1", "N", "IH0", "K", "S"], synonyms: ["rebirth", "fire", "rise"] },
  prism: { phonemes: ["P", "R", "IH1", "Z", "AH0", "M"], synonyms: ["spectrum", "lens", "refraction"] },
  prophecy: { phonemes: ["P", "R", "AA1", "F", "AH0", "S", "IY0"], synonyms: ["oracle", "foresight", "omen"] },
  quantum: { phonemes: ["K", "W", "AA1", "N", "T", "AH0", "M"], synonyms: ["quanta", "discrete", "leap"] },
  quest: { phonemes: ["K", "W", "EH1", "S", "T"], synonyms: ["journey", "search", "grail"] },
  relic: { phonemes: ["R", "EH1", "L", "IH0", "K"], synonyms: ["artifact", "remain", "sacred"] },
  rune: { phonemes: ["R", "UW1", "N"], synonyms: ["letter", "secret", "carving"] },
  sail: { phonemes: ["S", "EY1", "L"], synonyms: ["voyage", "canvas", "wind"] },
  sanctuary: { phonemes: ["S", "AE1", "NG", "K", "CH", "UW0", "EH2", "R", "IY0"], synonyms: ["refuge", "temple", "haven"] },
  scepter: { phonemes: ["S", "EH1", "P", "T", "ER0"], synonyms: ["rod", "rule", "staff"] },
  sigil: { phonemes: ["S", "IH1", "JH", "AH0", "L"], synonyms: ["seal", "glyph", "mark"] },
  silver: { phonemes: ["S", "IH1", "L", "V", "ER0"], synonyms: ["argent", "moon", "coin"] },
  siren: { phonemes: ["S", "AY1", "R", "AH0", "N"], synonyms: ["song", "lure", "sea"] },
  spark: { phonemes: ["S", "P", "AA1", "R", "K"], synonyms: ["ignite", "ember", "seed"] },
  star: { phonemes: ["S", "T", "AA1", "R"], synonyms: ["sun", "sirius", "light"] },
  sun: { phonemes: ["S", "AH1", "N"], synonyms: ["sol", "gold", "day"] },
  sword: { phonemes: ["S", "AO1", "R", "D"], synonyms: ["blade", "excalibur", "edge"] },
  talisman: { phonemes: ["T", "AE1", "L", "IH0", "S", "M", "AH0", "N"], synonyms: ["charm", "amulet", "ward"] },
  tarot: { phonemes: ["T", "AE1", "R", "OW0"], synonyms: ["arcana", "deck", "spread"] },
  temple: { phonemes: ["T", "EH1", "M", "P", "AH0", "L"], synonyms: ["shrine", "sanctum", "altar"] },
  tetra: { phonemes: ["T", "EH1", "T", "R", "AH0"], synonyms: ["four", "tetrahedron", "lattice"] },
  throne: { phonemes: ["TH", "R", "OW1", "N"], synonyms: ["seat", "crown", "rule"] },
  tide: { phonemes: ["T", "AY1", "D"], synonyms: ["current", "moon", "flow"] },
  treasure: { phonemes: ["T", "R", "EH1", "ZH", "ER0"], synonyms: ["hoard", "gold", "booty"] },
  trident: { phonemes: ["T", "R", "AY1", "D", "AH0", "N", "T"], synonyms: ["spear", "poseidon", "three"] },
  vault: { phonemes: ["V", "AO1", "L", "T"], synonyms: ["safe", "arch", "keep"] },
  vessel: { phonemes: ["V", "EH1", "S", "AH0", "L"], synonyms: ["ship", "container", "grail"] },
  voyage: { phonemes: ["V", "OY1", "IH0", "JH"], synonyms: ["journey", "passage", "sail"] },
  wave: { phonemes: ["W", "EY1", "V"], synonyms: ["swell", "signal", "tide"] },
  wonder: { phonemes: ["W", "AH1", "N", "D", "ER0"], synonyms: ["awe", "marvel", "question"] },
  zenith: { phonemes: ["Z", "IY1", "N", "IH0", "TH"], synonyms: ["apex", "summit", "peak"] },
  zephyr: { phonemes: ["Z", "EH1", "F", "ER0"], synonyms: ["breeze", "west", "wind"] },
  // crypto expansion
  blockchain: { phonemes: ["B", "L", "AA1", "K", "CH", "EY2", "N"], synonyms: ["ledger", "chain", "consensus"] },
  wallet: { phonemes: ["W", "AA1", "L", "AH0", "T"], synonyms: ["purse", "keys", "account"] },
  hash: { phonemes: ["HH", "AE1", "SH"], synonyms: ["digest", "fingerprint", "sha"] },
  nonce: { phonemes: ["N", "AA1", "N", "S"], synonyms: ["once", "counter", "salt"] },
  node: { phonemes: ["N", "OW1", "D"], synonyms: ["peer", "vertex", "host"] },
  token: { phonemes: ["T", "OW1", "K", "AH0", "N"], synonyms: ["coin", "symbol", "ticket"] },
  taproot: { phonemes: ["T", "AE1", "P", "R", "UW2", "T"], synonyms: ["root", "schnorr", "upgrade"] },
  satoshi: { phonemes: ["S", "AH0", "T", "OW1", "SH", "IY0"], synonyms: ["nakamoto", "genesis", "unit"] },
  ethereum: { phonemes: ["IH0", "TH", "IH1", "R", "IY0", "AH0", "M"], synonyms: ["ether", "evm", "mainnet"] },
  solana: { phonemes: ["S", "OW0", "L", "AA1", "N", "AH0"], synonyms: ["sol", "lattice", "fast"] },
  ledger: { phonemes: ["L", "EH1", "JH", "ER0"], synonyms: ["book", "record", "chain"] },
  mine: { phonemes: ["M", "AY1", "N"], synonyms: ["dig", "forge", "claim"] },
  mint: { phonemes: ["M", "IH1", "N", "T"], synonyms: ["coin", "issue", "fresh"] },
  uruu: { phonemes: ["UH0", "R", "UW1"], synonyms: ["token", "zksync", "live"] },
  excal: { phonemes: ["EH1", "K", "S", "K", "AE0", "L"], synonyms: ["excalibur", "sword", "ledger"] },
  surprise: { phonemes: ["S", "ER0", "P", "R", "AY1", "Z"], synonyms: ["wonder", "twist", "gift"] },
  juice: { phonemes: ["JH", "UW1", "S"], synonyms: ["essence", "nectar", "power"] },  answer: { phonemes: ["AE1", "N", "S", "ER0"], synonyms: ["response", "solution", "reply"] },
  analyze: { phonemes: ["AE1", "N", "AH0", "L", "AY2", "Z"], synonyms: ["examine", "study", "inspect"] },
  computer: { phonemes: ["K", "AH0", "M", "P", "Y", "UW1", "T", "ER0"], synonyms: ["machine", "processor", "device"] },
  data: { phonemes: ["D", "EY1", "T", "AH0"], synonyms: ["information", "facts", "records"] },
  evidence: { phonemes: ["EH1", "V", "AH0", "D", "AH0", "N", "S"], synonyms: ["proof", "support", "indication"] },
  explain: { phonemes: ["IH0", "K", "S", "P", "L", "EY1", "N"], synonyms: ["clarify", "describe", "interpret"] },
  language: { phonemes: ["L", "AE1", "NG", "G", "W", "AH0", "JH"], synonyms: ["speech", "tongue", "communication"] },
  learn: { phonemes: ["L", "ER1", "N"], synonyms: ["study", "understand", "discover"] },
  logic: { phonemes: ["L", "AA1", "JH", "IH0", "K"], synonyms: ["reason", "inference", "rationality"] },
  model: { phonemes: ["M", "AA1", "D", "AH0", "L"], synonyms: ["system", "representation", "framework"] },
  pattern: { phonemes: ["P", "AE1", "T", "ER0", "N"], synonyms: ["structure", "sequence", "design"] },
  question: { phonemes: ["K", "W", "EH1", "S", "CH", "AH0", "N"], synonyms: ["query", "inquiry", "problem"] },
  reason: { phonemes: ["R", "IY1", "Z", "AH0", "N"], synonyms: ["cause", "logic", "explanation"] },
  science: { phonemes: ["S", "AY1", "AH0", "N", "S"], synonyms: ["research", "inquiry", "knowledge"] },
  software: { phonemes: ["S", "AO1", "F", "T", "W", "EH2", "R"], synonyms: ["program", "application", "code"] },
  system: { phonemes: ["S", "IH1", "S", "T", "AH0", "M"], synonyms: ["structure", "network", "method"] },
  technology: { phonemes: ["T", "EH0", "K", "N", "AA1", "L", "AH0", "JH", "IY0"], synonyms: ["engineering", "tools", "innovation"] },
  test: { phonemes: ["T", "EH1", "S", "T"], synonyms: ["check", "trial", "examination"] },
  time: { phonemes: ["T", "AY1", "M"], synonyms: ["duration", "moment", "era"] },
  understand: { phonemes: ["AH2", "N", "D", "ER0", "S", "T", "AE1", "N", "D"], synonyms: ["comprehend", "grasp", "know"] },
  world: { phonemes: ["W", "ER1", "L", "D"], synonyms: ["earth", "life", "universe"] },
};

// ── Anubis thesaurus (dark staff: antonym rings) ────────────────────
export const ANUBIS_THESAURUS: Record<string, AnubisEntry> = {
  // classical roots (unchanged — preserves existing readings)
  entropy: { phonemes: ["EH1", "N", "T", "R", "AH0", "P", "IY0"], antonyms: ["order", "creation", "structure"] },
  shadow: { phonemes: ["SH", "AE1", "D", "OW0"], antonyms: ["light", "illumination", "clarity"] },
  void: { phonemes: ["V", "OY1", "D"], antonyms: ["fullness", "abundance", "presence"] },
  chaos: { phonemes: ["K", "EY1", "AA0", "S"], antonyms: ["order", "cosmos", "harmony"] },
  death: { phonemes: ["D", "EH1", "TH"], antonyms: ["life", "birth", "growth"] },
  silence: { phonemes: ["S", "AY1", "L", "AH0", "N", "S"], antonyms: ["sound", "word", "utterance"] },
  loss: { phonemes: ["L", "AO1", "S"], antonyms: ["gain", "profit", "win"] },
  doubt: { phonemes: ["D", "AW1", "T"], antonyms: ["faith", "certainty", "trust"] },
  kraken: { phonemes: ["K", "R", "AA1", "K", "AH0", "N"], antonyms: ["calm", "peace", "stillness"] },
  abyss: { phonemes: ["AH0", "B", "IH1", "S"], antonyms: ["peak", "summit", "height"] },
  ghost: { phonemes: ["G", "OW1", "S", "T"], antonyms: ["living", "alive", "corporal"] },
  rust: { phonemes: ["R", "AH1", "S", "T"], antonyms: ["shine", "luster", "polish"] },
  fracture: { phonemes: ["F", "R", "AE1", "K", "CH", "ER0"], antonyms: ["mend", "repair", "unify"] },
  eclipse: { phonemes: ["IH0", "K", "L", "IH1", "P", "S"], antonyms: ["reveal", "unveil", "expose"] },
  dissonance: { phonemes: ["D", "IH1", "S", "AH0", "N", "AH0", "N", "S"], antonyms: ["harmony", "accord", "concord"] },
  mirage: { phonemes: ["M", "ER0", "AA1", "ZH"], antonyms: ["reality", "truth", "substance"] },
  wither: { phonemes: ["W", "IH1", "DH", "ER0"], antonyms: ["bloom", "flourish", "thrive"] },
  venom: { phonemes: ["V", "EH1", "N", "AH0", "M"], antonyms: ["antidote", "cure", "nectar"] },
  oblivion: { phonemes: ["AH0", "B", "L", "IH1", "V", "IY0", "AH0", "N"], antonyms: ["memory", "remembrance", "eternity"] },
  exile: { phonemes: ["EH1", "G", "Z", "AY0", "L"], antonyms: ["home", "belonging", "return"] },
  sacrifice: { phonemes: ["S", "AE1", "K", "R", "AH0", "F", "AY2", "S"], antonyms: ["gain", "reward", "boon"] },
  mirror: { phonemes: ["M", "IH1", "R", "ER0"], antonyms: ["truth", "reality", "substance"] },
  labyrinth: { phonemes: ["L", "AE1", "B", "AH0", "R", "IH2", "N", "TH"], antonyms: ["path", "clarity", "exit"] },
  whisper: { phonemes: ["W", "IH1", "S", "P", "ER0"], antonyms: ["shout", "roar", "proclamation"] },
  solitude: { phonemes: ["S", "AA1", "L", "AH0", "T", "UW2", "D"], antonyms: ["company", "crowd", "companionship"] },
  torment: { phonemes: ["T", "AO1", "R", "M", "EH2", "N", "T"], antonyms: ["peace", "comfort", "relief"] },
  collapse: { phonemes: ["K", "AH0", "L", "AE1", "P", "S"], antonyms: ["rise", "build", "erect"] },
  shudder: { phonemes: ["SH", "AH1", "D", "ER0"], antonyms: ["calm", "still", "soothe"] },
  ashes: { phonemes: ["AE1", "SH", "AH0", "Z"], antonyms: ["phoenix", "rebirth", "fire"] },
  gloaming: { phonemes: ["G", "L", "OW1", "M", "IH0", "NG"], antonyms: ["dawn", "morning", "light"] },
  // dark expansion
  betrayal: { phonemes: ["B", "IH0", "T", "R", "EY1", "AH0", "L"], antonyms: ["loyalty", "faith", "troth"] },
  blight: { phonemes: ["B", "L", "AY1", "T"], antonyms: ["bloom", "health", "harvest"] },
  burden: { phonemes: ["B", "ER1", "D", "AH0", "N"], antonyms: ["relief", "ease", "lift"] },
  curse: { phonemes: ["K", "ER1", "S"], antonyms: ["blessing", "boon", "grace"] },
  decay: { phonemes: ["D", "IH0", "K", "EY1"], antonyms: ["growth", "bloom", "renewal"] },
  despair: { phonemes: ["D", "IH0", "S", "P", "EH1", "R"], antonyms: ["hope", "faith", "courage"] },
  doom: { phonemes: ["D", "UW1", "M"], antonyms: ["salvation", "dawn", "reprieve"] },
  dread: { phonemes: ["D", "R", "EH1", "D"], antonyms: ["courage", "calm", "welcome"] },
  drought: { phonemes: ["D", "R", "AW1", "T"], antonyms: ["rain", "flood", "plenty"] },
  dusk: { phonemes: ["D", "AH1", "S", "K"], antonyms: ["dawn", "sunrise", "morning"] },
  dust: { phonemes: ["D", "AH1", "S", "T"], antonyms: ["gold", "harvest", "rain"] },
  famine: { phonemes: ["F", "AE1", "M", "AH0", "N"], antonyms: ["feast", "plenty", "harvest"] },
  fear: { phonemes: ["F", "IH1", "R"], antonyms: ["courage", "valor", "trust"] },
  fog: { phonemes: ["F", "AA1", "G"], antonyms: ["clarity", "sun", "sight"] },
  gloom: { phonemes: ["G", "L", "UW1", "M"], antonyms: ["glow", "cheer", "light"] },
  grave: { phonemes: ["G", "R", "EY1", "V"], antonyms: ["cradle", "birth", "spring"] },
  grief: { phonemes: ["G", "R", "IY1", "F"], antonyms: ["joy", "solace", "delight"] },
  hollow: { phonemes: ["HH", "AA1", "L", "OW0"], antonyms: ["full", "solid", "whole"] },
  hunger: { phonemes: ["HH", "AH1", "NG", "G", "ER0"], antonyms: ["plenty", "feast", "satiety"] },
  malice: { phonemes: ["M", "AE1", "L", "AH0", "S"], antonyms: ["kindness", "goodwill", "mercy"] },
  mist: { phonemes: ["M", "IH1", "S", "T"], antonyms: ["clarity", "noon", "sight"] },
  mourn: { phonemes: ["M", "AO1", "R", "N"], antonyms: ["celebrate", "rejoice", "sing"] },
  night: { phonemes: ["N", "AY1", "T"], antonyms: ["day", "dawn", "noon"] },
  null: { phonemes: ["N", "AH1", "L"], antonyms: ["value", "presence", "one"] },
  omen: { phonemes: ["OW1", "M", "AH0", "N"], antonyms: ["promise", "luck", "blessing"] },
  plague: { phonemes: ["P", "L", "EY1", "G"], antonyms: ["cure", "health", "balm"] },
  poison: { phonemes: ["P", "OY1", "Z", "AH0", "N"], antonyms: ["antidote", "nectar", "cure"] },
  pyre: { phonemes: ["P", "AY1", "ER0"], antonyms: ["cradle", "spring", "rain"] },
  rot: { phonemes: ["R", "AA1", "T"], antonyms: ["bloom", "fresh", "preserve"] },
  ruin: { phonemes: ["R", "UW1", "AH0", "N"], antonyms: ["restoration", "build", "glory"] },
  scar: { phonemes: ["S", "K", "AA1", "R"], antonyms: ["heal", "smooth", "mend"] },
  sorrow: { phonemes: ["S", "AA1", "R", "OW0"], antonyms: ["joy", "gladness", "mirth"] },
  specter: { phonemes: ["S", "P", "EH1", "K", "T", "ER0"], antonyms: ["flesh", "living", "presence"] },
  static: { phonemes: ["S", "T", "AE1", "T", "IH0", "K"], antonyms: ["signal", "music", "flow"] },
  storm: { phonemes: ["S", "T", "AO1", "R", "M"], antonyms: ["calm", "stillness", "haven"] },
  thorn: { phonemes: ["TH", "AO1", "R", "N"], antonyms: ["petal", "balm", "rose"] },
  tomb: { phonemes: ["T", "UW1", "M"], antonyms: ["cradle", "womb", "birth"] },
  treachery: { phonemes: ["T", "R", "EH1", "CH", "ER0", "IY0"], antonyms: ["loyalty", "honor", "faith"] },
  twilight: { phonemes: ["T", "W", "AY1", "L", "AY2", "T"], antonyms: ["dawn", "noon", "morning"] },
  undertow: { phonemes: ["AH1", "N", "D", "ER0", "T", "OW2"], antonyms: ["buoyancy", "surface", "lift"] },
  vanish: { phonemes: ["V", "AE1", "N", "IH0", "SH"], antonyms: ["appear", "remain", "endure"] },
  vertigo: { phonemes: ["V", "ER1", "T", "IH0", "G", "OW2"], antonyms: ["balance", "ground", "steady"] },
  wound: { phonemes: ["W", "UW1", "N", "D"], antonyms: ["heal", "mend", "salve"] },
  wraith: { phonemes: ["R", "EY1", "TH"], antonyms: ["living", "body", "presence"] },
  wreck: { phonemes: ["R", "EH1", "K"], antonyms: ["salvage", "build", "launch"] },

};

// ── Grapheme-to-phoneme engine ──────────────────────────────────────
// Longest-match digraph pass, soft c/g, silent final e, stress on the
// first vowel. Deterministic; ARPABET-shaped output for any input word.
const MULTIGRAPHS: Array<[string, string[]]> = [
  ["tch", ["CH"]],
  ["igh", ["AY"]],
  ["eau", ["OW"]],
  ["ough", ["AO"]],
  ["ch", ["CH"]],
  ["sh", ["SH"]],
  ["th", ["TH"]],
  ["ph", ["F"]],
  ["wh", ["W"]],
  ["ng", ["NG"]],
  ["qu", ["K", "W"]],
  ["ck", ["K"]],
  ["gh", []],
  ["ee", ["IY"]],
  ["ea", ["IY"]],
  ["oo", ["UW"]],
  ["ai", ["EY"]],
  ["ay", ["EY"]],
  ["oa", ["OW"]],
  ["ou", ["AW"]],
  ["ow", ["AW"]],
  ["oi", ["OY"]],
  ["oy", ["OY"]],
  ["au", ["AO"]],
  ["aw", ["AO"]],
  ["ie", ["AY"]],
  ["oe", ["OW"]],
  ["ue", ["UW"]],
];

const VOWEL_PHONEMES = new Set([
  "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW",
]);

const SINGLE_GRAPHEMES: Record<string, string[]> = {
  a: ["AE"], b: ["B"], c: ["K"], d: ["D"], e: ["EH"], f: ["F"], g: ["G"],
  h: ["HH"], i: ["IH"], j: ["JH"], k: ["K"], l: ["L"], m: ["M"], n: ["N"],
  o: ["AA"], p: ["P"], q: ["K"], r: ["R"], s: ["S"], t: ["T"], u: ["AH"],
  v: ["V"], w: ["W"], x: ["K", "S"], y: ["Y"], z: ["Z"],
};

const SOFTENERS = new Set(["e", "i", "y"]);

export function graphemesToPhonemes(raw: string): string[] {
  const word = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return ["AH0"];
  const out: string[] = [];
  let stressed = false;
  let i = 0;
  const push = (tokens: string[]) => {
    for (const t of tokens) {
      if (VOWEL_PHONEMES.has(t)) {
        out.push(t + (stressed ? "0" : "1"));
        stressed = true;
      } else {
        out.push(t);
      }
    }
  };
  while (i < word.length) {
    // silent final e after a consonant sound
    if (word[i] === "e" && i === word.length - 1 && out.length > 0 && !VOWEL_PHONEMES.has(out[out.length - 1].replace(/[0-9]/g, ""))) {
      i += 1;
      continue;
    }
    const multi = MULTIGRAPHS.find(([g]) => word.startsWith(g, i));
    if (multi) {
      push(multi[1]);
      i += multi[0].length;
      continue;
    }
    const ch = word[i];
    const next = word[i + 1] ?? "";
    if (ch === "c" && SOFTENERS.has(next)) push(["S"]);
    else if (ch === "g" && SOFTENERS.has(next)) push(["JH"]);
    else if (ch === "y" && i > 0) push(["IY"]);
    else push(SINGLE_GRAPHEMES[ch] ?? []);
    i += 1;
  }
  return out.length ? out : ["AH0"];
}

// ── Lookup with light stemming, then G2P fallback ───────────────────
function stems(w: string): string[] {
  const out = [w];
  if (w.endsWith("ies") && w.length > 4) out.push(w.slice(0, -3) + "y");
  if (w.endsWith("es") && w.length > 3) out.push(w.slice(0, -2));
  if (w.endsWith("s") && w.length > 3) out.push(w.slice(0, -1));
  if (w.endsWith("ing") && w.length > 4) {
    out.push(w.slice(0, -3));
    out.push(w.slice(0, -3) + "e");
  }
  if (w.endsWith("ed") && w.length > 3) {
    out.push(w.slice(0, -2));
    out.push(w.slice(0, -1));
  }
  return out;
}

export function lookupSphinx(word: string): SphinxEntry {
  const w = word.toLowerCase();
  for (const s of stems(w)) {
    const hit = SPHINX_THESAURUS[s];
    if (hit) return hit;
  }
  return { phonemes: graphemesToPhonemes(w), synonyms: [w] };
}

export function lookupAnubis(word: string): AnubisEntry {
  const w = word.toLowerCase();
  for (const s of stems(w)) {
    const hit = ANUBIS_THESAURUS[s];
    if (hit) return hit;
  }
  return { phonemes: graphemesToPhonemes(w), antonyms: [w] };
}

export interface LexiconConstellation {
  root: string;
  nodes: Array<{ word: string; phonemes: string[] }>;
  edges: Array<{ from: string; to: string; relation: "synonym" | "antonym" }>;
}

/** Build a deterministic, bounded concept map from the local Sphinx/Anubis rings. */
export function buildLexiconConstellation(word: string): LexiconConstellation {
  const root = word.toLowerCase().replace(/[^a-z0-9-]/g, "").trim() || "caduceus";
  const sphinx = lookupSphinx(root);
  const anubis = lookupAnubis(root);
  const edges = [
    ...sphinx.synonyms.filter((item) => item.toLowerCase() !== root).map((to) => ({ from: root, to, relation: "synonym" as const })),
    ...anubis.antonyms.filter((item) => item.toLowerCase() !== root).map((to) => ({ from: root, to, relation: "antonym" as const })),
  ].slice(0, 8);
  const related = [...new Set(edges.map((edge) => edge.to.toLowerCase()))];
  return {
    root,
    nodes: [
      { word: root, phonemes: sphinx.phonemes },
      ...related.map((relatedWord) => ({ word: relatedWord, phonemes: lookupSphinx(relatedWord).phonemes })),
    ],
    edges,
  };
}

export const LEXICON_STATS = {
  sphinxWords: Object.keys(SPHINX_THESAURUS).length,
  anubisWords: Object.keys(ANUBIS_THESAURUS).length,
} as const;
