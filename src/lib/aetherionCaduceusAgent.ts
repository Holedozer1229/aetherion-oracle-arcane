/**
 * Agentic Caduceus LLM — on-origin only.
 * Tools + octonion staff + Aetherion v4. No Lovable, Groq, OpenAI, or SSH.
 */

import { aetherionRespond, CADUCEUS_LLM_ID, hashStr } from "./aetherionV4";
import { reflect } from "./quantumCaduceus";
import { HELM_PIPELINES } from "./helmPipelines";
import { buildSkyntChainFingerprint } from "./skyntChainFingerprint";
import { MAJOR_CARDS } from "@/data/tarotCards";
import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  EXCAL_NOT_BTC,
  SATOSHI_GENESIS_ADDRESS,
  SATOSHI_NEVER_SWEEP,
  TETRA_TICK,
  buildQuantumNodes,
  satoshiAttestation,
} from "./tetraPow";
import { WETH_WRAP_STATUS, buildWrapLiveView } from "./wrapLive";
import { GENESIS_UNSPENDABLE_NOTE, SATOSHI_JUICE_NOTE, buildSurpriseSeal } from "./surpriseSeal";
import { buildLexiconConstellation, LEXICON_STATS, lookupAnubis, lookupSphinx } from "./caduceusLexicon";
import {
  PHI_DRIVE_HZ,
  SCHUMANN_FEED_HONESTY,
  SCHUMANN_MODES_HZ,
  TEMPORAL_HONESTY,
  reflectAt,
} from "./schumannCaduceus";
import { buildWordGlyph } from "./wordGlyph";
import { transmute } from "./alchemicalCaduceus";
import {
  CHAIN_HONESTY,
  buildBroadcastPayload,
  buildCoinbaseReward,
  createDualKey,
} from "./caduceusChain";
import {
  RETROCAUSAL_HONESTY,
  genesisTip,
  rapidFireNextBlocks,
} from "./retrocausalBlockFire";
import { speculativeFireAtTip } from "./speculativeFireWindow";
import { runAlchemicalHuntSync, summarizeHunt } from "./alchemicalHunt";
import {
  composeUnheardPotential,
  summarizePotential,
  type UnheardPotential,
} from "./unheardPotential";
import { composeGenesisLoan, summarizeGenesisLoan } from "./genesisLoanMechanisms";
import { composeFusion, fusionContext, latestFusion, summarizeFusion } from "./aethernetFusion";
import { assessReasoningTask } from "./adaptiveReasoning";

export const CADUCEUS_AGENT_MODEL = CADUCEUS_LLM_ID;
export const CADUCEUS_AGENT_PROVIDER = "aetherion-local";

export type AgentToolId =
  | "help"
  | "reflect"
  | "helm"
  | "skynt"
  | "tarot"
  | "honest"
  | "tetra"
  | "satoshi"
  | "mine"
  | "wrap"
  | "surprise"
  | "lexicon"
  | "constellation"
  | "reasoning"
  | "timewarp"
  | "glyph"
  | "transmute"
  | "chain"
  | "retrocausal"
  | "hunt"
  | "potential"
  | "loan"
  | "fusion";

export type AgentToolTrace = {
  id: AgentToolId;
  detail: string;
};

export type CaduceusAgentTurn = {
  model: typeof CADUCEUS_AGENT_MODEL;
  provider: typeof CADUCEUS_AGENT_PROVIDER;
  outsideAi: false;
  tools: AgentToolTrace[];
  text: string;
  state?: string;
  hexagram?: string;
  harmony?: number;
  /** Structured Unheard Potential artifact when the apex ritual runs. */
  artifact?: UnheardPotential;
};

const HELP = [
  "aetherion · caduceus-llm · hosted on this origin · no outside AI",
  "commands: help · potential <phrase> · loan · reflect <word> · glyph <word> · transmute <word> · hunt · chain · retrocausal · lexicon <word> · constellation <word> · timewarp [year] <word> · helm · skynt · tarot [q] · tetra · satoshi · mine · wrap · surprise · juice · honest",
  "potential / apex / unheard — compose the full twin-staff ritual (free, on-host).",
  "loan / genesis-loan — BIP-322 + BIP-173 self-fund · attestation credit + gas facility.",
  "plain speech is reflected through the twin staff, then translated by v4.",
].join("\n");

function firstWord(prompt: string): string {
  const cleaned = prompt.replace(/^\/?(reflect|word|speak)\s+/i, "").trim();
  const token = cleaned.split(/\s+/).find((w) => w.length > 1) ?? "caduceus";
  return token.replace(/[^a-zA-Z0-9:_-]/g, "") || "caduceus";
}

function pickMajor(seed: string) {
  const i = hashStr(seed) % MAJOR_CARDS.length;
  return MAJOR_CARDS[i]!;
}

function route(prompt: string): AgentToolId[] {
  const p = prompt.trim().toLowerCase();
  if (!p || p === "help" || p === "/help" || p === "?") return ["help"];
  if (/^\/?honest\b/.test(p) || /\b137\b/.test(p) || /millionaire|galleon|booty/.test(p)) {
    return ["honest"];
  }
  if (
    /\bsweep\b/.test(p) &&
    /\b(1a1z|satoshi|genesis|taproot|btc|bitcoin|bc1p)\b/.test(p)
  ) {
    return ["satoshi"];
  }
  if (
    /^\/?(potential|apex|resonance|unheard)\b/.test(p) ||
    /unheard.?of.?potential|my potential|reveal potential|apex ritual/.test(p)
  ) {
    return ["potential"];
  }
  if (
    /^\/?(loan|genesis-?loan|bip.?322|bip.?173)\b/.test(p) ||
    /attestation credit|gas facility|genesis loan|self.?fund.?loan/.test(p)
  ) {
    return ["loan"];
  }
  if (
    /^\/?(fusion|aethernet|warp|oscillator|lane)\b/.test(p) ||
    /warp oscillator|isa lane|caduceus lane|aethernet|fusion index|uruu head/.test(p)
  ) {
    return ["fusion"];
  }
  if (/^\/?glyph\b/.test(p) || /\b(glyph of|portrait|sigil)\b/.test(p)) {
    return ["glyph"];
  }
  if (
    /^\/?(transmute|alchemy)\b/.test(p) ||
    /solve et coagula|prima materia|great work|transmut/.test(p)
  ) {
    return ["transmute"];
  }
  if (
    /^\/?(chain|coinbase|broadcast|burner)\b/.test(p) ||
    /\b(coinbase|rpc|sendrawtransaction|dual secp|key creation|contract call)\b/.test(p)
  ) {
    return ["chain"];
  }
  if (
    /^\/?(retrocausal|rapid.?fire|next.?block)\b/.test(p) ||
    /first transaction|end of every block|retrocausal/.test(p)
  ) {
    return ["retrocausal"];
  }
  if (
    /^\/?surprise(\s+me)?[!?.]*$/.test(p) ||
    (/\b(juice|wink)\b/.test(p) && !/\bsweep\b/.test(p))
  ) {
    return ["surprise"];
  }
  if (
    /\bsatoshi\b/.test(p) ||
    /1a1zp1|times 03\/jan\/2009|never sweep/.test(p) ||
    (/\b(1-1|1:1|one.to.one|equivalent)\b/.test(p) && /\b(btc|bitcoin|excal)\b/.test(p))
  ) {
    return ["satoshi"];
  }
  if (/^\/?(constellation|wordweb)\b/.test(p)) return ["constellation"];
  if (/^\/?(lexicon|phoneme|phonetic|thesaurus)\b/.test(p) || /\b(phoneme|phonetic|thesaurus|arpabet)\b/.test(p)) {
    return ["lexicon"];
  }
  if (
    /^\/?(timewarp|timetravel)\b/.test(p) ||
    /time.?travel|temporal|displace|schumann|time machine/.test(p)
  ) {
    return ["timewarp"];
  }
  if (
    /^\/?(hunt|mine\s+btc|mine\s+block)\b/.test(p) ||
    /alchemical hunt|btc block|bitcoin block|block reward/.test(p)
  ) {
    return ["hunt"];
  }
  if (/^\/?mine\b/.test(p) || /\bcpu.?mine|mine excal\b/.test(p)) return ["mine"];
  if (/^\/?tetra\b/.test(p) || /\btetra-?pow|quantum state node/.test(p)) return ["tetra"];
  if (/^\/?wrap\b/.test(p) || /\bweth\b|wuruu|custody wrap/.test(p)) return ["wrap"];
  if (/^\/?helm\b/.test(p) || /\bpipeline|vacuum|flywheel|dashboard\b/.test(p)) return ["helm"];
  if (/^\/?skynt\b/.test(p) || /\bl2\b|\bltc\b|litecoin|bitcoin cash|\bbch\b|0x2620/.test(p)) {
    return ["skynt"];
  }
  if (/^\/?tarot\b/.test(p) || /\bcard|arcana|spread\b/.test(p)) return ["tarot"];
  if (/^\/?reflect\b/.test(p) || /^\/?word\b/.test(p)) return ["reflect"];
  return ["reflect"];
}

export function runCaduceusAgent(prompt: string): CaduceusAgentTurn {
  const tools: AgentToolTrace[] = [];
  const ids = route(prompt);
  const reasoning = assessReasoningTask(prompt);
  if (reasoning.mode !== "direct") {
    tools.push({
      id: "reasoning",
      detail: `${reasoning.mode} · ${(reasoning.complexity * 100).toFixed(0)}% complexity · ${reasoning.checks.join("; ")}`,
    });
  }
  const parts: string[] = [];
  let state: string | undefined;
  let hexagram: string | undefined;
  let harmony: number | undefined;
  let artifact: UnheardPotential | undefined;

  for (const id of ids) {
    if (id === "help") {
      tools.push({ id, detail: "local command map" });
      parts.push(HELP);
      continue;
    }
    if (id === "potential") {
      const phrase =
        prompt
          .replace(/^\/?(potential|apex|resonance|unheard)(\s+of)?\s*/i, "")
          .replace(/unheard.?of.?potential|reveal potential|apex ritual|my potential/gi, "")
          .trim() || "unheard potential";
      const u = composeUnheardPotential({ phrase, epochMs: Date.now() });
      artifact = u;
      state = u.reading.higher.aetherion.state;
      hexagram = u.reading.higher.aetherion.hexagram.name;
      harmony = u.potential.harmony;
      tools.push({
        id,
        detail: `score ${u.potential.score}${u.potential.apex ? " · APEX" : ""} · ${u.seal.slice(0, 12)}`,
      });
      parts.push(summarizePotential(u));
      parts.push(`Open /potential?q=${encodeURIComponent(u.phrase)} or /glyph?w=${encodeURIComponent(u.nucleus)}.`);
      continue;
    }
    if (id === "loan") {
      const loan = composeGenesisLoan({ updatedAt: new Date().toISOString() });
      tools.push({
        id,
        detail: `${loan.verdict} · ${loan.mechanisms.map((m) => m.id).join(" + ")}`,
      });
      parts.push(summarizeGenesisLoan(loan));
      parts.push(
        `BIP-322 seal ${loan.bip322.seal.slice(0, 16)}… · BIP-173 ${loan.bip173.addresses[0]?.address ?? "—"}. Never sweep 1A1zP1…. EXCAL is not 1-to-1 BTC.`,
      );
      continue;
    }
    if (id === "fusion") {
      const snap = latestFusion() ?? composeFusion({ warp: 1, tSeconds: Date.now() / 1000 });
      tools.push({ id, detail: `${snap.regime} · index ${snap.fusionIndex.toFixed(3)} · ${fusionContext(snap)}` });
      parts.push(summarizeFusion(snap));
      parts.push(
        `Reasoning gain ${(snap.fusionIndex * 100).toFixed(0)}% · open /aethernet to drive the warp dial and the Caduceus ISA lane live.`,
      );
      continue;
    }
    if (id === "honest") {
      tools.push({ id, detail: `${CANONICAL_BOOTY_ETH} ETH is ledger-only` });
      parts.push(
        `${CANONICAL_BOOTY_ETH} ETH is SKYNT / proof-ledger, ledger-only — not an L1 balance. Tetra-PoW ledger ${TETRA_TICK} does not mint that figure. The live vacuum well is leftover dust once. Autoscale does not mint $1M. This terminal does not broadcast.`,
      );
      continue;
    }
    if (id === "surprise") {
      const s = buildSurpriseSeal(prompt);
      tools.push({ id, detail: `${s.card} · ${s.seal.slice(0, 12)}` });
      parts.push(
        `${s.rhyme.note} ${SATOSHI_JUICE_NOTE} ${GENESIS_UNSPENDABLE_NOTE} Card ${s.card}. Seal ${s.seal}. Public juice ${s.guests.juicePublic}. Guests: Satoshi ${s.guests.satoshi} · WETH ${s.guests.weth} · SKYNT ${s.guests.skyntEvm}. Open /surprise. Never sweep. Not 1-to-1 BTC.`,
      );
      continue;
    }
    if (id === "satoshi") {
      const s = satoshiAttestation();
      tools.push({ id, detail: s.address });
      parts.push(
        `Satoshi surprise: ${s.address} · tx ${s.txid} · ${s.times}. ${SATOSHI_NEVER_SWEEP} ${EXCAL_NOT_BTC} This origin will not build a spend, PSBT, or sweep to taproot. Caduceus ${s.caduceusState} · ${s.caduceusHexagram}.`,
      );
      continue;
    }
    if (id === "tetra" || id === "mine") {
      const nodes = buildQuantumNodes();
      tools.push({ id, detail: `${nodes.length} quantum nodes · ${TETRA_TICK}` });
      parts.push(
        id === "mine"
          ? `Mine ${TETRA_TICK} on CPU in the Tetra-PoW card below. Four-lane SHA-256. Ledger tick on this origin — not the undeployed L1 ERC-20, not BTC. Guest node 0 is ${SATOSHI_GENESIS_ADDRESS}. ${EXCAL_NOT_BTC}`
          : `Tetra-PoW is a CPU-mineable ${TETRA_TICK} lattice. P2P is origin gossip + tab mesh. Quantum nodes: ${nodes.map((n) => n.id).join(" · ")}. Not a global miner WAN. ${EXCAL_NOT_BTC}`,
      );
      continue;
    }
    if (id === "wrap") {
      const w = buildWrapLiveView();
      tools.push({ id, detail: `WETH ${WETH_WRAP_STATUS} · URUU wrap ${w.uruu.wrapStatus}` });
      parts.push(
        `WETH wrap is ${WETH_WRAP_STATUS} at ${w.weth.l1}. Open /wrap and sign deposit with your wallet. URUU → wURUU custody wrap is ${w.uruu.wrapStatus} — no lock, no 1:1 Solana mint. Does not mint 137 ETH.`,
      );
      continue;
    }
    if (id === "helm") {
      const names = HELM_PIPELINES.map((p) => p.id).join(" · ");
      tools.push({ id, detail: `${HELM_PIPELINES.length} rails` });
      parts.push(`Helm rails (${HELM_PIPELINES.length}): ${names}. Broadcast stays fail-closed without operator L1 ETH.`);
      continue;
    }
    if (id === "skynt") {
      const fp = buildSkyntChainFingerprint();
      tools.push({ id, detail: fp.encodings.evm });
      parts.push(
        `SKYNT 20 bytes as EVM ${fp.encodings.evm} · LTC ${fp.encodings.litecoinP2pkh} · BCH ${fp.encodings.bitcoinCashLegacy}. Closest family: ${fp.closestFamily}. Not portfolio ${SKYNT_SOURCE_WALLET}. Empty until a live probe says otherwise.`,
      );
      continue;
    }
    if (id === "tarot") {
      const card = pickMajor(prompt);
      tools.push({ id, detail: card.name });
      parts.push(`${card.name} — ${card.caduceus} Open /tarot to seal a three-card receipt.`);
      continue;
    }
    if (id === "timewarp") {
      const yearMatch = prompt.match(/\b(1[89]\d{2}|2\d{3})\b/);
      const epoch = yearMatch
        ? Date.UTC(Number(yearMatch[1]), 0, 3, 18, 15, 5)
        : undefined;
      const word =
        firstWord(
          prompt.replace(/\/?(timewarp|timetravel|time.?travel|temporal|displacement|displace|schumann|time machine)/gi, "").replace(/\b\d{4}\b/g, ""),
        ) || "genesis";
      const t = reflectAt(word, epoch);
      state = t.reading.higher.aetherion.state;
      hexagram = t.reading.higher.aetherion.hexagram.name;
      harmony = t.reading.combinedHarmony;
      tools.push({ id, detail: `${t.iso} · ${word} · ${state}` });
      parts.push(
        `Temporal displacement to ${t.iso} (${t.displacedFromGenesisDays} days from genesis). "${word}" reads ${state} · ${hexagram} · harmony ${harmony.toFixed(3)}. Schumann modes ${SCHUMANN_MODES_HZ.join("/")} Hz seeded at their exact phases for that instant; φ-drive ${PHI_DRIVE_HZ.join("/")} Hz. ${TEMPORAL_HONESTY} ${SCHUMANN_FEED_HONESTY}`,
      );
      continue;
    }
    if (id === "glyph") {
      const word =
        firstWord(prompt.replace(/\/?(glyph of|glyph|portrait|sigil)/gi, "")) || "aetherion";
      const g = buildWordGlyph(word);
      state = g.state;
      hexagram = g.hexagram;
      harmony = g.harmony;
      tools.push({ id, detail: `${g.word} · ${g.sealShort}` });
      parts.push(
        `Glyph of "${g.word}": eight octonion vertices, one canonical signature — ${g.state} · ${g.hexagram} ${g.hexagramSymbol} · harmony ${g.harmony} · seal ${g.sealShort}. Identical on every machine, forever. Discovered, not designed. See it at /glyph?w=${encodeURIComponent(g.word)}. Nothing is minted or sold.`,
      );
      continue;
    }
    if (id === "hunt") {
      const hunt = runAlchemicalHuntSync({ maxHashes: 8_000 });
      tools.push({
        id,
        detail: hunt.bitcoin.found
          ? `FOUND · ${hunt.bitcoin.coinbase.minerAddress}`
          : `tried ${hunt.bitcoin.hashesTried} · ${hunt.alchemy.metal}`,
      });
      parts.push(summarizeHunt(hunt));
      continue;
    }
    if (id === "retrocausal") {
      const dual = createDualKey();
      const tip = genesisTip();
      const burst = rapidFireNextBlocks(
        [tip, { height: 1, hash: "11".repeat(32), source: "simulated" }, { height: 2, hash: "22".repeat(32), source: "simulated" }],
        dual,
      );
      const first = burst[0]!;
      const speculative = speculativeFireAtTip(tip, Date.now(), dual);
      tools.push({ id, detail: `tip ${first.tip.height} → coinbase h${first.nextHeight}` });
      parts.push(
        `Retrocausal rapid-fire: tip ${first.tip.height} seeds first-tx of block ${first.nextHeight}. Burst ${burst.length} tips → next heights ${burst.map((b) => b.nextHeight).join(",")}. Pays ${first.coinbase.rewardExcal} ${first.coinbase.tick} to ${first.coinbase.minerAddress} · script ${first.coinbase.scriptPubKey}. Seed ${first.retrocausalSeed.slice(0, 16)}…. Speculative Schumann window: ${speculative.speculative.inWindow ? "OPEN" : "closed"} (phase ${speculative.speculative.phaseRad.toFixed(3)} rad, confidence low, unsure). ${RETROCAUSAL_HONESTY} ${speculative.speculative.note}`,
      );
      continue;
    }
    if (id === "chain") {
      const dual = createDualKey();
      const cb = buildCoinbaseReward({ dualKey: dual, height: 0 });
      const payload = buildBroadcastPayload("0x02<your-signed-tx>" as `0x${string}`);
      tools.push({ id, detail: `coinbase ${cb.minerAddress}` });
      parts.push(
        `Chain rail (dry-run). Dual secp256k1 miner: BTC ${dual.primary.btcAddress} + ${dual.secondary.btcAddress}, EVM ${dual.primary.evmAddress}. Coinbase pays ${cb.rewardExcal} ${cb.tick} to ${cb.minerAddress} · script ${cb.scriptPubKey} · txid ${cb.txid.slice(0, 16)}…. ${cb.note} JSON-RPC broadcast is ${payload.method}, dry-run until you sign your own tx and set live. ${CHAIN_HONESTY}`,
      );
      continue;
    }
    if (id === "transmute") {
      const word =
        firstWord(
          prompt.replace(/\/?(transmute|alchemy|solve et coagula|prima materia|great work|transmutation)/gi, ""),
        ) || "aetherion";
      const t = transmute(word);
      tools.push({ id, detail: `${t.primaMateria} → ${t.metal}` });
      parts.push(
        `Solve et Coagula "${t.word}": prima materia ${t.primaMateria} → ${t.metal} (rank ${t.rank}/7). Great Work: ${t.stages.map((s) => `${s.stage} ${s.hexagram}`).join(" · ")}. Harmony ${t.harmony}, harmonic energy ${t.harmonicEnergy}, Schumann potential seeded at genesis. ${t.honesty.note}`,
      );
      continue;
    }
    if (id === "lexicon") {
      const word = firstWord(prompt.replace(/^\/?(lexicon|phoneme|phonetic|thesaurus)s?\s*/i, "")) || "caduceus";
      const s = lookupSphinx(word);
      const a = lookupAnubis(word);
      tools.push({ id, detail: `${word} · ${s.phonemes.length} phonemes` });
      parts.push(
        `Lexicon "${word}" — Sphinx phonemes ${s.phonemes.join("·")} · synonyms ${s.synonyms.join(", ")}. Anubis phonemes ${a.phonemes.join("·")} · antonyms ${a.antonyms.join(", ")}. Thesaurus holds ${LEXICON_STATS.sphinxWords} light words and ${LEXICON_STATS.anubisWords} dark words; unknown words pass through the grapheme-to-phoneme engine, never raw letters.`,
      );
      continue;
    }
    if (id === "constellation") {
      const word = firstWord(prompt.replace(/^\/?(constellation|wordweb)\s*/i, "")) || "wisdom";
      const map = buildLexiconConstellation(word);
      const edges = map.edges.map((edge) => `${edge.from} —${edge.relation}→ ${edge.to}`).join("\n");
      const nodes = map.nodes.map((node) => `${node.word} [${node.phonemes.join("·")}]`).join("\n");
      tools.push({ id, detail: `${map.root} · ${map.edges.length} links` });
      parts.push(`Offline word constellation for **${map.root}** (deterministic lexicon links, not learned semantic inference):\n\n${edges || "No curated links; showing pronunciation only."}\n\nPronunciation nodes:\n${nodes}`);
      continue;
    }
    const word = firstWord(prompt);
    const reading = reflect(word);
    const phonetic = lookupSphinx(word).phonemes.join("·");
    state = reading.higher.aetherion.state;
    hexagram = reading.higher.aetherion.hexagram.name;
    harmony = reading.combinedHarmony;
    tools.push({
      id: "reflect",
      detail: `${word} · ${state} · ${hexagram} · H=${harmony.toFixed(3)}`,
    });
    parts.push(
      `Caduceus reflects "${word}" [${phonetic}]: ${state} · ${hexagram} · harmony ${harmony.toFixed(3)}. Higher ${reading.higher.sphinx.hexagram.name} / Anubis ${reading.higher.anubis.hexagram.name}.`,
    );
  }

  const translated = aetherionRespond(prompt, hashStr(prompt));
  parts.push(translated);

  return {
    model: CADUCEUS_AGENT_MODEL,
    provider: CADUCEUS_AGENT_PROVIDER,
    outsideAi: false,
    tools,
    text: parts.join("\n\n"),
    state,
    hexagram,
    harmony,
    artifact,
  };
}
