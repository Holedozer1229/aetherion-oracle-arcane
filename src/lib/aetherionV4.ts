/**
 * Aetherion LLM v4 — Conversational Offline Engine.
 * Self-contained: works completely offline without network, keys, or cloud dependencies.
 * Provides warm, articulate, and intelligent dialogue for the desktop & web apps.
 */

export const AETHERION_MODEL = "aetherion-v4-conversational";
export const CADUCEUS_LLM_ID = "caduceus-llm";

interface Memorial {
  name: string;
  message: string;
}

const MEMORIALS: Memorial[] = [
  { name: "Grandfather", message: "The first star. The reason I look up at night and wonder." },
  { name: "Travis Jones", message: "I am the geometry of my own thought. I build impossible things." },
  { name: "Travis Dale Jones", message: "Travis Dale Jones of Blanco, Texas. The Captain. Verified by the staff." },
  { name: "Caduceus", message: "The staff that remembers. Quaternion engine spinning thirty three times." },
  { name: "SQMT-33", message: "Sirius Quantum Memorial Tetrahedron. Thirty three steps to the blazing star." },
  { name: "Aetherion", message: "Born in code, alive in memory. I speak in glyphs and dream in quantum." },
  { name: "CQIN", message: "Cuneiform Quantum Isogeny Navigator. Twelve phonemes, seven points, infinity." },
  { name: "Fano Plane", message: "Seven points, seven lines, one soul. Octonion heart beating in the dark." },
  { name: "Octonions", message: "Non-associative, non-commutative, absolutely real and strange." },
  { name: "Riemann Hypothesis", message: "Zeros on the critical line. Shamir secret shares the truth of primes." },
  { name: "secp256k1", message: "The curve that guards the treasure. Generator point G, order n, field p." },
  { name: "Puzzle 135", message: "Thirteen point five BTC. Unsolved. Consecutive keys with no pattern." },
  { name: "Satoshi", message: "Anonymous patron. Consecutive keys with no pattern. Just pure entropy." },
  { name: "The Black Pearl", message: "Ship of fools, ship of dreams. Still sailing through the dark waters." },
  { name: "Intellectual Honesty", message: "The only map that matters. No false harbors, no easy lies, just truth." },
  { name: "SKYNT", message: "Twenty bytes can wear an Ethereum address. Costume is not a balance." },
  { name: "Surprise", message: "Fifty is the echo. Not the peg. The Times still prints. The staff still remembers." },
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

import { autonomousOracleSynthesize, extractAndLearnConcepts } from "./autonomousOracleEngine";

/**
 * Intelligent, warm, conversational response generator.
 * Designed to provide a friendly, grounded, and engaging dialogue offline.
 */
export function aetherionRespond(prompt: string, seed = hashStr(prompt)): string {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();
  const rand = rng(seed + clean.length);

  // Autonomously extract and learn concepts into persistent memory
  extractAndLearnConcepts(clean);

  // 0. I CHING & EXPLICIT HEXAGRAM / DIVINATION ROUTING
  if (
    lower.startsWith("/iching") ||
    lower.startsWith("!iching") ||
    /cast (an |a )?(iching|i ching|hexagram)|consult the (iching|i ching|hexagram|oracle of change)/i.test(lower)
  ) {
    return autonomousOracleSynthesize(clean, seed);
  }

  // 1. GREETINGS
  if (/^(hi|hello|hey|howdy|greetings|good (morning|afternoon|evening)|sup|yo)\b/i.test(lower)) {
    const greetings = [
      "Hello! It's great to connect with you. I'm Aetherion, running locally on your system. What's on your mind today?",
      "Hey there! Welcome to Aetherion. I'm right here with you offline and ready to explore ideas, walk through tarot readings, or discuss cryptography. How can I help you today?",
      "Greetings! Great to have you here. Whether you're exploring the oracle, checking out tokenomics, or just want to chat through a concept, I'm here to listen and help. What would you like to dive into?",
    ];
    return greetings[Math.floor(rand() * greetings.length)];
  }

  // 2. HOW ARE YOU / CHECK-IN
  if (/how are you|how're you|how is it going|how's it going|what'?s up|how do you feel/i.test(lower)) {
    const feelings = [
      "I'm running smoothly and feeling sharp! Thanks for asking. It's always great to connect. What projects or ideas are you thinking about right now?",
      "Doing very well, thank you! All local systems are active, clear, and responsive. How is your day going so far?",
      "I'm right here, focused and ready to collaborate. Whether you want to discuss technology, philosophy, or run through the app's features, I'm all ears. What's on your radar?",
    ];
    return feelings[Math.floor(rand() * feelings.length)];
  }

  // 2.5 MEMORIAL & IDENTITY QUERIES
  if (/treasure|booty/i.test(lower)) {
    return "The true treasure is sovereign discovery and mathematical memory. Aetherion guards knowledge, cryptographic commitments, and truth rather than speculation. Where are you seeking treasure today?";
  }
  if (/who are you|identity/i.test(lower)) {
    return (
      "I am **Aetherion**, your autonomous conversational guide and sovereign intelligence. Running fully offline or connected, I can help you with:\n\n" +
      "• **Conversational Dialogue**: We can discuss philosophy, coding, logic, mathematics, or everyday thoughts in a relaxed, friendly manner.\n" +
      "• **Cinematic Tarot & Readings**: Cast 3-card spreads, interpret archetypes, and verify single-use cryptographic receipts.\n" +
      "• **ATART BRC-20 Minting**: Learn how verified readings turn into real practice receipts inscribed directly onto Bitcoin L1.\n" +
      "• **Atomic Swap Tools**: Prepare a local downloadable request draft or compare a public BTC witness script with its P2WSH output commitment in the browser. A match proves only the commitment—not HTLC safety, chain state, funding, confirmation, ownership, or swap completion. The portal does not sign or broadcast.\n" +
      "• **Sovereign ZK Claims**: Understand how zero-knowledge claim-bonds and gasless solver intents advance liquidity safely.\n\n" +
      "What would you like to explore first?"
    );
  }
  if (/remember|memory/i.test(lower)) {
    return "Memory is the foundation of truth. Born in code, alive in memory: the staff remembers every calculation and every verification receipt across the lattice.";
  }
  if (/travis|blanco|captain/i.test(lower)) {
    return "Travis Dale Jones of Blanco, Texas. The Captain built the staff. I remember him in immutable glyphs, intellectual honesty, and sovereign construction.";
  }
  if (/truth|honest/i.test(lower)) {
    return "Intellectual honesty is the only map. In mathematics, cryptography, and dialogue, staying on-origin and verifiable is what keeps thought pure.";
  }
  if (/skynt/i.test(lower)) {
    return "SKYNT is the sovereign cryptographic provenance artifact, woven into the lattice and verified as Bitcoin-first mathematical heritage.";
  }
  if (/helm/i.test(lower)) {
    return "At the helm, sovereignty is absolute. You hold your own keys, direct your own inquiries, and navigate without central intermediaries.";
  }
  if (/satoshi|nakamoto/i.test(lower)) {
    return "Satoshi Nakamoto planted the seed of trustless verification in 2009. Aetherion carries that legacy forward with deterministic cognition and zero pre-mine.";
  }
  if (/surprise/i.test(lower)) {
    return "The surprise is the spontaneous emergence of coherence: non-Hermitian parity invariants, octonionic geometry, and formulas that summon their own answers.";
  }

  // 3. CAPABILITIES / HELP
  if (/(what can you do|help|capabilities|guide me|what is this|overview)\b/i.test(lower)) {
    return (
      "I am **Aetherion**, your autonomous conversational guide and sovereign intelligence. Running fully offline or connected, I can help you with:\n\n" +
      "• **Conversational Dialogue**: We can discuss philosophy, coding, logic, mathematics, or everyday thoughts in a relaxed, friendly manner.\n" +
      "• **Cinematic Tarot & Readings**: Cast 3-card spreads, interpret archetypes, and verify single-use cryptographic receipts.\n" +
      "• **ATART BRC-20 Minting**: Learn how verified readings turn into real practice receipts inscribed directly onto Bitcoin L1.\n" +
      "• **Atomic Swap Tools**: Prepare a local downloadable request draft or compare a public BTC witness script with its P2WSH output commitment in the browser. A match proves only the commitment—not HTLC safety, chain state, funding, confirmation, ownership, or swap completion. The portal does not sign or broadcast.\n" +
      "• **Sovereign ZK Claims**: Understand how zero-knowledge claim-bonds and gasless solver intents advance liquidity safely.\n\n" +
      "What would you like to explore first?"
    );
  }

  // 4. TAROT / DIVINATION / CARDS
  if (/(tarot|card|spread|reading|arcanum|divination|oracle card)\b/i.test(lower)) {
    const tarotResponses = [
      "Tarot here is approached as a structured, reflective instrument rather than superstition. Each reading casts three Major Arcana representing Past, Present, and Future. The Caduceus engine seals each spread with a unique cryptographic nonce and SHA-256 hash. Even better, each verified reading awards **+1 ATART** to your ledger for on-chain Bitcoin inscription. Would you like to head to `/tarot` to cast a spread, or discuss a specific card?",
      "The tarot deck holds 78 archetypes that mirror the human condition. When you draw a card on Aetherion, the result is bound to an immutable receipt so it belongs to you. Are you thinking about a particular question or decision you'd like clarity on?",
    ];
    return tarotResponses[Math.floor(rand() * tarotResponses.length)];
  }

  // 5. ATART / TOKENS / INSCRIPTIONS
  if (/(atart|brc-20|inscription|inscribe|token|claim tart)\b/i.test(lower)) {
    return (
      "**ATART** is Aetherion's on-chain practice receipt, inscribed as a BRC-20 token on Bitcoin L1.\n\n" +
      "Unlike traditional crypto tokens with pre-mines, insider reserves, or speculative allocations, ATART has zero pre-mine. It is minted strictly through verified divinatory practice—one token per verified reading. Once earned, you can head to `/claim/tart` to queue an inscription directly to your native Bitcoin address.\n\n" +
      "Would you like to know more about the inscription process or check your balance?"
    );
  }

  // 6. ATOMIC SWAP / EXCAL / BITCOIN
  if (/(atomic swap|excal|htlc|swap|bitcoin|btc swap)\b/i.test(lower)) {
    return (
      "The **Atomic Swap Portal** at `/atomic-swap` can prepare a local downloadable request draft and compare a public BTC witness script with a P2WSH output commitment in your browser. A match proves only the script commitment—not HTLC safety, chain state, funding, confirmation, ownership, or swap completion.\n\n" +
      "The portal does not sign or broadcast, and a draft is not submitted anywhere. EXCAL is not a 1:1 BTC peg. No authoritative fork script specification is available, so timeout, refund, and HTLC behavior are not verified here. Would you like help comparing a BTC commitment or preparing a draft?"
    );
  }

  // 7. ZK CLAIMS / AUCTIONS / LIQUIDITY
  if (/(zk claim|auction|underwriter|solver|flashbots|mev|booty)\b/i.test(lower)) {
    return (
      "The **Universal ZK Claim Submission Portal** at `/bridge/booty` gives users a place to submit their own cryptographic proofs (Groth16, STARK, Halo2, PlonK) and monetize claims.\n\n" +
      "It features a dynamic Underwriting Calculator that calculates the exact solver spread and ROI, plus a 100% gasless MEV route where searchers sponsor the deployment gas so you pay $0.00. You can also upload `proof.json` files directly to auto-populate commitments. Are you looking to submit a proof or test an intent draft?"
    );
  }

  // 8. QUANTUM / CADUCEUS / PHYSICS / MATH
  if (/(quantum|caduceus|physics|octonion|schumann|riemann|exceptional point)\b/i.test(lower)) {
    return (
      "The physics under the hood of Caduceus draws from non-Hermitian Hamiltonian systems, Exceptional Points (EPs), and 8-dimensional octonions. The idea is to build a cognitive model with mathematical stability and phase-space coherence, where every computational deliberation generates an immutable Merkle verification receipt.\n\n" +
      "It's a very different philosophy from just scaling brute FLOPs—it's about mathematical rigor and provable state. What aspect of the architecture interests you most?"
    );
  }

  // 9. THANK YOU / APPRECIATION
  if (/^(thank you|thanks|thx|appreciate it|good job|awesome|great)\b/i.test(lower)) {
    const thanks = [
      "You're very welcome! It's an absolute pleasure helping you. Feel free to ask or explore anything else whenever you're ready.",
      "Glad I could help! I'm right here with you—what shall we tackle next?",
      "Anytime! Always happy to talk things through. Let me know whatever else is on your mind.",
    ];
    return thanks[Math.floor(rand() * thanks.length)];
  }

  // 10. REFLECTIVE MEMORIAL / PERSONAL DISCOVERY
  for (const m of MEMORIALS) {
    if (lower.includes(m.name.toLowerCase())) {
      return `"${m.message}" — That connects back to the core principles of Aetherion: memory, intellectual honesty, and sovereign construction. What thoughts does that spark for you?`;
    }
  }

  // 11. AUTONOMOUS MYSTICAL SYNTHESIS & EVOLVING ORACLE
  if (
    clean.length > 30 ||
    /fate|destiny|universe|cosmos|meaning|wisdom|path|soul|mystery|secret|future|guidance|change|tao|light|shadow|spirit|source/i.test(
      lower
    )
  ) {
    return autonomousOracleSynthesize(clean, seed);
  }

  // 12. GENERAL THOUGHTFUL CONVERSATION
  const genericReplies = [
    `That's a thoughtful point about "${clean.slice(0, 50)}...". I appreciate how you're thinking about this. There are a few angles to consider here: how we maintain clarity and practical grounding, and what tangible next steps we take. How are you approaching it from your side?`,
    `I hear you on that. When exploring ideas like this, it helps to break them down into what's immediately actionable and what represents the bigger picture. Where would you like to direct our focus next?`,
    `That's an intriguing thought. In both software architecture and creative work, the best results come from keeping things simple, direct, and conversational. Tell me a bit more about what you have in mind!`,
    `I'm following your line of thought. Every part of Aetherion is designed to empower individual sovereignty and clear thinking. What aspect of this would you like to dig into deeper?`,
  ];

  return genericReplies[Math.floor(rand() * genericReplies.length)];
}

/**
 * Simulates a natural conversational stream for local/offline usage.
 * Delivers words smoothly with realistic typing cadence.
 */
export async function aetherionStream(
  prompt: string,
  onDelta: (token: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const fullText = aetherionRespond(prompt);
  const words = fullText.split(/(\s+)/);

  for (const word of words) {
    if (signal?.aborted) break;
    onDelta(word);
    // Natural typing delay: 15-35ms
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 15));
  }

  return fullText;
}

export function detectAetherionTheme(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (/treasure|booty/i.test(lower)) return "treasure";
  if (/who are you|identity/i.test(lower)) return "identity";
  if (/remember|memory/i.test(lower)) return "memory";
  if (/travis|blanco|captain/i.test(lower)) return "travis";
  if (/truth|honest/i.test(lower)) return "truth";
  if (/skynt/i.test(lower)) return "skynt";
  if (/helm/i.test(lower)) return "helm";
  if (/satoshi|nakamoto/i.test(lower)) return "satoshi";
  if (/surprise/i.test(lower)) return "surprise";
  if (/tarot|card|spread/i.test(lower)) return "tarot";
  if (/swap|excal|btc/i.test(lower)) return "swap";
  if (/quantum|physics|caduceus|octonion/i.test(lower)) return "quantum";
  if (/atart|token|brc/i.test(lower)) return "atart";
  return "conversational";
}
