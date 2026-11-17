#!/usr/bin/env node
/**
 * Aetherion-Oracle — standalone CLI executable.
 *
 * Bundles the Caduceus LLM, octonionic reflection engine, EXCAL RPC client,
 * and spectral math tools into a single Node.js CLI.
 *
 * Usage:
 *   aetherion-oracle reflect <word>       Twin-staff octonionic reflection
 *   aetherion-oracle speak <prompt>       Aetherion v4 LLM response
 *   aetherion-oracle tarot [question]     Draw a tarot card reading
 *   aetherion-oracle glyph <word>         Build a word glyph
 *   aetherion-oracle chain [method]       Query EXCAL chain state
 *   aetherion-oracle repl                 Interactive REPL mode
 *   aetherion-oracle help                 Show this help
 */

import { aetherionRespond, hashStr, detectAetherionTheme } from "@/lib/aetherionV4.js";
import { reflect } from "@/lib/quantumCaduceus.js";
import { lookupSphinx, lookupAnubis } from "@/lib/caduceusLexicon.js";
import { MAJOR_CARDS } from "@/data/tarotCards.js";
import { excaliburGet } from "@/lib/excaliburRpc.js";
import { ollamaChat, ollamaChatStream, ollamaHealthCheck } from "@/lib/ollamaClient.js";
import { readLine } from "node:readline";
import { argv, exit, env } from "node:process";

// ── Version ──────────────────────────────────────────────────────────
const VERSION = "0.1.1";
const NAME = "Aetherion-Oracle";

// ── Ollama hybrid mode state ─────────────────────────────────────────
let useOllama = false;
let useStreaming = false;
let ollamaAvailable = false;
let ollamaEndpoint = "";
let ollamaModel = "";
let ollamaModels: string[] = [];

// ── Banner ───────────────────────────────────────────────────────────
const BANNER = `
  ╔═══════════════════════════════════════════════════════════╗
  ║           A E T H E R I O N   O R A C L E               ║
  ║           Caduceus LLM · v${VERSION.padEnd(3)}                              ║
  ║           On-origin · No outside AI · Deterministic      ║
  ╚═══════════════════════════════════════════════════════════╝
`;

// ── Help ─────────────────────────────────────────────────────────────
const HELP = `
${BANNER}

Usage:
  aetherion-oracle [options] <command> [args...]

Options:
  --ollama                Use Ollama backend for complex reasoning
  --stream                Stream Ollama responses token by token
  --model <name>          Ollama model name (default: llama3.2)

Commands:
  reflect <word>          Twin-staff octonionic reflection of a word
  speak <prompt>          Aetherion v4 LLM response to a prompt
  tarot [question]        Draw a tarot card with Caduceus reading
  glyph <word>            Build a word glyph from phonemes
  chain [method]          Query EXCAL chain state (getblockcount, etc.)
  repl                    Interactive REPL mode
  ollama-status           Check Ollama connectivity and list models
  help                    Show this help message

Hybrid Mode:
  With --ollama, identity and theme queries use the memorial engine
  (on-origin, deterministic), while complex reasoning uses Ollama.
  In REPL, toggle with 'set ollama on' / 'set ollama off'.

Examples:
  aetherion-oracle reflect genesis
  aetherion-oracle speak "What is the Caduceus?"
  aetherion-oracle --ollama speak "Explain Riemann zeros"
  aetherion-oracle --ollama --stream speak "Tell me about octonions"
  aetherion-oracle tarot "Will the treasure be found?"
  aetherion-oracle chain getblockcount
  aetherion-oracle repl

Environment:
  EXCALIBUR_RPC_URL       EXCAL node endpoint (default: http://127.0.0.1:9432)
  OLLAMA_ENDPOINT         Ollama base URL (default: http://127.0.0.1:11434)
  OLLAMA_MODEL            Ollama model name (default: llama3.2)
  OLLAMA_API_KEY          Ollama API key (optional)
`;

// ── Helpers ──────────────────────────────────────────────────────────

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

// ── Commands ─────────────────────────────────────────────────────────

function cmdReflect(word) {
  const r = reflect(word);
  const h = r.higher;
  const l = r.lower;
  console.log(`\n  ═══ Reflection: "${word}" ═══\n`);
  console.log(`  ── Higher Staff ──`);
  console.log(`  Sphinx state:    ${h.sphinx.stateName} (${h.sphinx.vitality})`);
  console.log(`  Sphinx wisdom:   ${h.sphinx.wisdom.toFixed(4)}`);
  console.log(`  Anubis state:    ${h.anubis.stateName}`);
  console.log(`  Anubis chaos:    ${h.anubis.chaos.toFixed(4)}`);
  console.log(`  Aetherion:       ${h.aetherion.state}`);
  console.log(`  Hexagram:        #${h.aetherion.hexagram.number} ${h.aetherion.hexagram.name}`);
  console.log(`  Harmony:         ${h.aetherion.harmony.toFixed(4)}`);
  console.log(`  Vibration:       ${h.vibration.toFixed(2)}`);
  console.log(`\n  ── Lower Staff ──`);
  console.log(`  Sphinx state:    ${l.sphinx.stateName} (${l.sphinx.vitality})`);
  console.log(`  Sphinx wisdom:   ${l.sphinx.wisdom.toFixed(4)}`);
  console.log(`  Anubis state:    ${l.anubis.stateName}`);
  console.log(`  Anubis chaos:    ${l.anubis.chaos.toFixed(4)}`);
  console.log(`  Aetherion:       ${l.aetherion.state}`);
  console.log(`  Hexagram:        #${l.aetherion.hexagram.number} ${l.aetherion.hexagram.name}`);
  console.log(`  Harmony:         ${l.aetherion.harmony.toFixed(4)}`);
  console.log(`  Vibration:       ${l.vibration.toFixed(2)}`);
  console.log(`\n  ── Combined ──`);
  console.log(`  Axis:            0x${r.axis.toString(16)}`);
  console.log(`  Combined harmony: ${r.combinedHarmony.toFixed(4)}`);
  console.log(`  Vibration:       ${r.vibration.toFixed(2)}`);
  console.log(`  Octonion:        [${r.octonion.map((x) => x.toFixed(4)).join(", ")}]\n`);
}

async function cmdSpeak(prompt, forceMemorial = false) {
  const theme = detectAetherionTheme(prompt);
  const isIdentityQuery = ["identity", "memory", "travis", "truth", "skynt", "helm", "satoshi", "surprise", "temporal", "alchemy", "tetra", "wrap"].includes(theme);
  const shouldUseMemorial = forceMemorial || isIdentityQuery;

  if (useOllama && !shouldUseMemorial && ollamaAvailable) {
    await cmdSpeakOllama(prompt);
  } else {
    cmdSpeakMemorial(prompt, theme);
  }
}

function cmdSpeakMemorial(prompt, theme) {
  const response = aetherionRespond(prompt);
  console.log(`\n  ═══ Aetherion Oracle (Memorial) ═══`);
  console.log(`  Theme: ${theme}\n`);
  console.log(`  ${response}\n`);
}

async function cmdSpeakOllama(prompt) {
  console.log(`\n  ═══ Aetherion Oracle (Ollama) ═══`);
  console.log(`  Endpoint: ${ollamaEndpoint}\n`);
  
  try {
    if (useStreaming) {
      await ollamaChatStream(
        [{ role: "user", content: prompt }],
        { model: ollamaModel },
        (token) => process.stdout.write(token),
        (result) => {
          console.log(`\n\n  Model: ${result.model}`);
        },
        (error) => {
          console.error(`\n  Ollama error: ${error.message}`);
        }
      );
    } else {
      const result = await ollamaChat(
        [{ role: "user", content: prompt }],
        { model: ollamaModel }
      );
      console.log(`  ${result.text}\n`);
      console.log(`  Model: ${result.model}\n`);
    }
  } catch (err) {
    console.error(`  Ollama error: ${err.message}`);
    console.error(`  Falling back to memorial engine.\n`);
    cmdSpeakMemorial(prompt, detectAetherionTheme(prompt));
  }
}

function cmdTarot(question) {
  const seed = question ? hashStr(question) : hashStr(Date.now().toString());
  const rand = mulberry32(seed);
  const card = MAJOR_CARDS[Math.floor(rand() * MAJOR_CARDS.length)];
  
  console.log(`\n  ═══ Tarot Reading ═══\n`);
  if (question) console.log(`  Question: ${question}\n`);
  console.log(`  Card: ${card.name} (${card.number})`);
  console.log(`  Keywords: ${card.keywords.join(", ")}\n`);
  console.log(`  Upright:`);
  console.log(`    ${card.upright}\n`);
  console.log(`  Caduceus reading:`);
  console.log(`    ${card.caduceus}\n`);
}

function cmdGlyph(word) {
  const sphinx = lookupSphinx(word);
  const anubis = lookupAnubis(word);
  const seed = hashStr(word);
  const glyphChars = "☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆";
  const rand = mulberry32(seed);
  let glyph = "";
  for (let i = 0; i < 8; i++) glyph += glyphChars[Math.floor(rand() * glyphChars.length)];
  
  console.log(`\n  ═══ Word Glyph: "${word}" ═══\n`);
  console.log(`  Sphinx phonemes: ${sphinx?.phonemes.join(" ") ?? "(unknown)"}`);
  console.log(`  Anubis phonemes: ${anubis?.phonemes.join(" ") ?? "(unknown)"}`);
  console.log(`  Glyph: ${glyph}\n`);
}

async function cmdChain(method) {
  const methods = {
    getblockcount: () => excaliburGet.blockCount(),
    getpeerinfo: () => excaliburGet.peerInfo(),
    getnetworkinfo: () => excaliburGet.networkInfo(),
    getmetrics: () => excaliburGet.metrics(),
  };
  
  const chosen = method || "getblockcount";
  if (!methods[chosen]) {
    console.error(`  Unknown method: ${chosen}`);
    console.error(`  Available: ${Object.keys(methods).join(", ")}`);
    exit(1);
  }
  
  try {
    console.log(`  Querying EXCAL: ${chosen}...`);
    const result = await methods[chosen]();
    console.log(`  Result:`, JSON.stringify(result, null, 2));
  } catch (err) {
    console.error(`  EXCAL error: ${err.message}`);
    console.error(`  Make sure AetherionEXCAL.exe is running on the configured port.`);
    exit(1);
  }
}

async function cmdRepl() {
  console.log(BANNER);
  if (useOllama) {
    if (ollamaAvailable) {
      console.log(`  [Ollama mode: ON — endpoint ${ollamaEndpoint}]`);
    } else {
      console.log(`  [Ollama mode: ON — but endpoint unreachable]`);
    }
  }
  console.log(`  Type 'help' for commands, 'exit' to quit.\n`);
  
  const rl = readLine.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "  ⟁ ",
  });
  
  const promptLoop = () => {
    rl.prompt();
    rl.on("line", async (line) => {
      const trimmed = line.trim();
      if (!trimmed) return promptLoop();
      
      const parts = trimmed.split(/\s+/);
      const cmd = parts[0].toLowerCase();
      const args = parts.slice(1);
      
      try {
        switch (cmd) {
          case "exit":
          case "quit":
          case ".q":
            rl.close();
            exit(0);
            break;
          case "help":
            console.log(HELP);
            break;
          case "set":
            if (args[0] === "ollama") {
              if (args[1] === "on") {
                useOllama = true;
                console.log(`  Ollama mode: ON`);
                if (!ollamaAvailable) {
                  console.log(`  (Endpoint not verified — will attempt on next speak)`);
                }
              } else if (args[1] === "off") {
                useOllama = false;
                console.log(`  Ollama mode: OFF (memorial engine only)`);
              } else {
                console.log(`  Usage: set ollama on|off`);
              }
            } else if (args[0] === "stream") {
              if (args[1] === "on") {
                useStreaming = true;
                console.log(`  Streaming: ON`);
              } else if (args[1] === "off") {
                useStreaming = false;
                console.log(`  Streaming: OFF`);
              } else {
                console.log(`  Usage: set stream on|off`);
              }
            } else {
              console.log(`  Unknown setting: ${args[0]}`);
              console.log(`  Available: ollama on|off, stream on|off`);
            }
            break;
          case "ollama-status":
            await cmdOllamaStatus();
            break;
          case "reflect":
            if (!args[0]) {
              console.log("  Usage: reflect <word>");
            } else {
              cmdReflect(args.join(" "));
            }
            break;
          case "speak":
            if (!args[0]) {
              console.log("  Usage: speak <prompt>");
            } else {
              await cmdSpeak(args.join(" "));
            }
            break;
          case "tarot":
            cmdTarot(args.join(" ") || null);
            break;
          case "glyph":
            if (!args[0]) {
              console.log("  Usage: glyph <word>");
            } else {
              cmdGlyph(args.join(" "));
            }
            break;
          case "chain":
            await cmdChain(args[0] || "getblockcount");
            break;
          default:
            // Plain speech goes through the twin staff, then Aetherion v4
            await cmdSpeak(trimmed);
            break;
        }
      } catch (err) {
        console.error(`  Error: ${err.message}`);
      }
      
      return promptLoop();
    });
  };
  
  promptLoop();
}

// ── Ollama status command ────────────────────────────────────────────

async function cmdOllamaStatus() {
  console.log(`\n  ═══ Ollama Status ═══\n`);
  const health = await ollamaHealthCheck();
  console.log(`  Endpoint:  ${health.endpoint}`);
  console.log(`  Reachable: ${health.reachable ? "✓ Yes" : "✗ No"}`);
  if (health.error) console.log(`  Error:     ${health.error}`);
  if (health.models && health.models.length > 0) {
    console.log(`  Models:    ${health.models.join(", ")}`);
  } else if (health.reachable) {
    console.log(`  Models:    (none found)`);
  }
  console.log();
}

// ── Parse flags ──────────────────────────────────────────────────────

function parseFlags(args) {
  const flags = { ollama: false, stream: false, model: "", rest: [] };
  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg === "--ollama") {
      flags.ollama = true;
    } else if (arg === "--stream") {
      flags.stream = true;
    } else if (arg === "--model" && i + 1 < args.length) {
      flags.model = args[i + 1];
      i++;
    } else if (arg.startsWith("--")) {
      // Unknown flag, skip
    } else {
      flags.rest.push(arg);
    }
    i++;
  }
  return flags;
}

// ── Main ─────────────────────────────────────────────────────────────

async function main() {
  const rawArgs = argv.slice(2);
  const parsed = parseFlags(rawArgs);
  const cmd = parsed.rest[0]?.toLowerCase() || "help";
  const rest = parsed.rest.slice(1);

  // Apply flags
  if (parsed.ollama) useOllama = true;
  if (parsed.stream) useStreaming = true;
  if (parsed.model) ollamaModel = parsed.model;

  // Check Ollama availability if requested
  if (useOllama) {
    const health = await ollamaHealthCheck();
    ollamaAvailable = health.reachable;
    ollamaEndpoint = health.endpoint;
    ollamaModels = health.models || [];
    if (!ollamaModel && ollamaModels.length > 0) {
      ollamaModel = ollamaModels[0];
    }
  }
  
  switch (cmd) {
    case "reflect":
      if (!rest[0]) {
        console.log("  Usage: aetherion-oracle reflect <word>");
        exit(1);
      }
      cmdReflect(rest.join(" "));
      break;
    case "speak":
      if (!rest[0]) {
        console.log("  Usage: aetherion-oracle speak <prompt>");
        exit(1);
      }
      await cmdSpeak(rest.join(" "));
      break;
    case "tarot":
      cmdTarot(rest.join(" ") || null);
      break;
    case "glyph":
      if (!rest[0]) {
        console.log("  Usage: aetherion-oracle glyph <word>");
        exit(1);
      }
      cmdGlyph(rest.join(" "));
      break;
    case "chain":
      await cmdChain(rest[0] || "getblockcount");
      break;
    case "repl":
      await cmdRepl();
      break;
    case "ollama-status":
      await cmdOllamaStatus();
      break;
    case "version":
    case "-v":
    case "--version":
      console.log(`${NAME} v${VERSION}`);
      break;
    case "help":
    case "-h":
    case "--help":
    default:
      console.log(HELP);
      break;
  }
}

main().catch((err) => {
  console.error(`  Fatal: ${err.message}`);
  exit(1);
});
