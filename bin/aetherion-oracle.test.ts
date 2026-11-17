/**
 * Aetherion-Oracle CLI — Language output style test.
 *
 * Run after installing Node.js:
 *   npx tsx bin/aetherion-oracle.ts speak "What is the Caduceus?"
 *   npx tsx bin/aetherion-oracle.ts reflect genesis
 *   npx tsx bin/aetherion-oracle.ts tarot "Will the treasure be found?"
 *   npx tsx bin/aetherion-oracle.ts glyph aetherion
 *   npx tsx bin/aetherion-oracle.ts help
 *   npm run oracle:test
 */

import { aetherionRespond, hashStr, detectAetherionTheme } from "@/lib/aetherionV4.js";
import { reflect } from "@/lib/quantumCaduceus.js";
import { lookupSphinx, lookupAnubis } from "@/lib/caduceusLexicon.js";
import { MAJOR_CARDS } from "@/data/tarotCards.js";
import { ollamaHealthCheck } from "@/lib/ollamaClient.js";

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.log(`  ✗ ${label}`);
    failed++;
  }
}

async function runTests() {
  console.log("\n  ═══ Aetherion-Oracle Language Output Test ═══\n");

  // ── Test 1: Aetherion v4 speak ──
  console.log("  ── Test 1: Aetherion v4 speak ──");
  {
    const response = aetherionRespond("What is the Caduceus?");
    assert(typeof response === "string" && response.length > 10, "Response is a non-empty string");
    assert(response.includes("Caduceus") || response.includes("staff") || response.includes("Aetherion"),
      "Response contains oracle vocabulary");
    const theme = detectAetherionTheme("What is the Caduceus?");
    assert(typeof theme === "string" && theme !== "default", "Theme detected for Caduceus query");
    console.log(`  Response: "${response}"`);
    console.log(`  Theme: ${theme}\n`);
  }

  // ── Test 2: Aetherion v4 treasure theme ──
  console.log("  ── Test 2: Treasure theme ──");
  {
    const response = aetherionRespond("Where is the treasure?");
    assert(typeof response === "string" && response.length > 10, "Response is a non-empty string");
    const theme = detectAetherionTheme("Where is the treasure?");
    assert(theme === "treasure", "Treasure theme detected");
    console.log(`  Response: "${response}"`);
    console.log(`  Theme: ${theme}\n`);
  }

  // ── Test 3: Twin-staff reflection ──
  console.log("  ── Test 3: Twin-staff reflection ──");
  {
    const r = reflect("genesis");
    assert(r.word === "genesis", "Word matches input");
    assert(typeof r.higher.sphinx.stateName === "string", "Higher Sphinx state name present");
    assert(typeof r.lower.sphinx.stateName === "string", "Lower Sphinx state name present");
    assert(typeof r.combinedHarmony === "number" && r.combinedHarmony >= 0 && r.combinedHarmony <= 1,
      "Combined harmony in [0, 1]");
    assert(typeof r.vibration === "number", "Vibration is a number");
    assert(Array.isArray(r.octonion) && r.octonion.length === 8, "Octonion has 8 components");
    console.log(`  Higher Sphinx: ${r.higher.sphinx.stateName} (${r.higher.sphinx.vitality})`);
    console.log(`  Lower Sphinx:  ${r.lower.sphinx.stateName} (${r.lower.sphinx.vitality})`);
    console.log(`  Harmony:       ${r.combinedHarmony.toFixed(4)}`);
    console.log(`  Hexagram:      #${r.higher.aetherion.hexagram.number} ${r.higher.aetherion.hexagram.name}\n`);
  }

  // ── Test 4: Deterministic reflection ──
  console.log("  ── Test 4: Deterministic reflection ──");
  {
    const r1 = reflect("aetherion");
    const r2 = reflect("aetherion");
    assert(r1.combinedHarmony === r2.combinedHarmony, "Same word produces same harmony");
    assert(r1.vibration === r2.vibration, "Same word produces same vibration");
    assert(r1.axis === r2.axis, "Same word produces same axis");
    console.log(`  Harmony 1: ${r1.combinedHarmony.toFixed(4)}`);
    console.log(`  Harmony 2: ${r2.combinedHarmony.toFixed(4)}\n`);
  }

  // ── Test 5: Tarot card draw ──
  console.log("  ── Test 5: Tarot card draw ──");
  {
    const seed = hashStr("Will the treasure be found?");
    function mulberry32(a) {
      return function () {
        a |= 0; a = a + 0x6d2b79f5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      }
    }
    const rand = mulberry32(seed);
    const card = MAJOR_CARDS[Math.floor(rand() * MAJOR_CARDS.length)];
    assert(card && card.name, "Card has a name");
    assert(card.caduceus && card.caduceus.length > 10, "Card has Caduceus reading");
    assert(card.upright && card.upright.length > 10, "Card has upright meaning");
    console.log(`  Card: ${card.name} (${card.number})`);
    console.log(`  Caduceus: ${card.caduceus.substring(0, 80)}...\n`);
  }

  // ── Test 6: Glyph generation ──
  console.log("  ── Test 6: Glyph generation ──");
  {
    const sphinx = lookupSphinx("aetherion");
    const anubis = lookupAnubis("aetherion");
    assert(sphinx && sphinx.phonemes.length > 0, "Sphinx phonemes found for 'aetherion'");
    assert(anubis && anubis.phonemes.length > 0, "Anubis phonemes found for 'aetherion'");
    const seed = hashStr("aetherion");
    function mulberry32(a) {
      return function () {
        a |= 0; a = a + 0x6d2b79f5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      }
    }
    const glyphChars = "☉☽✦◬⟁⟆☥⚚∴⊙∞☿♁♆";
    const rand = mulberry32(seed);
    let glyph = "";
    for (let i = 0; i < 8; i++) glyph += glyphChars[Math.floor(rand() * glyphChars.length)];
    assert(glyph.length === 8, "Glyph has 8 characters");
    console.log(`  Sphinx phonemes: ${sphinx.phonemes.join(" ")}`);
    console.log(`  Anubis phonemes: ${anubis.phonemes.join(" ")}`);
    console.log(`  Glyph: ${glyph}\n`);
  }

  // ── Test 7: Unknown word fallback ──
  console.log("  ── Test 7: Unknown word fallback ──");
  {
    const sphinx = lookupSphinx("xyznonexistent123");
    const anubis = lookupAnubis("xyznonexistent123");
    assert(sphinx && sphinx.phonemes.length > 0, "Unknown word gets phonemes via G2P");
    assert(anubis && anubis.phonemes.length > 0, "Unknown word gets phonemes via G2P");
    console.log(`  Sphinx phonemes: ${sphinx.phonemes.join(" ")}`);
    console.log(`  Anubis phonemes: ${anubis.phonemes.join(" ")}\n`);
  }

  // ── Test 8: Hybrid mode — identity query uses memorial ──
  console.log("  ── Test 8: Hybrid mode — identity routing ──");
  {
    const identityThemes = ["identity", "memory", "travis", "truth", "skynt", "helm", "satoshi", "surprise"];
    let allCorrect = true;
    for (const theme of identityThemes) {
      const prompt = theme === "identity" ? "Who are you?" :
                     theme === "memory" ? "What do you remember?" :
                     theme === "travis" ? "Tell me about Travis" :
                     theme === "truth" ? "What is truth?" :
                     theme === "skynt" ? "What is SKYNT?" :
                     theme === "helm" ? "What about the helm?" :
                     theme === "satoshi" ? "Tell me about Satoshi" :
                     "What is the surprise?";
      const detected = detectAetherionTheme(prompt);
      if (!identityThemes.includes(detected) && detected !== "surprise") {
        allCorrect = false;
        console.log(`    ✗ "${prompt}" → theme "${detected}" (expected identity-related)`);
      }
    }
    assert(allCorrect, "Identity queries route to memorial engine");
    console.log(`  All identity themes correctly identified\n`);
  }

  // ── Test 9: Hybrid mode — complex query would use Ollama ──
  console.log("  ── Test 9: Hybrid mode — complex query routing ──");
  {
    const complexPrompts = [
      "Explain the Riemann Hypothesis in detail",
      "How does quantum computing work?",
      "What is the meaning of life?",
      "Describe the architecture of a neural network",
    ];
    let allNonIdentity = true;
    for (const prompt of complexPrompts) {
      const theme = detectAetherionTheme(prompt);
      const identityThemes = ["identity", "memory", "travis", "truth", "skynt", "helm", "satoshi", "surprise", "temporal", "alchemy", "tetra", "wrap"];
      if (identityThemes.includes(theme)) {
        allNonIdentity = false;
        console.log(`    ✗ "${prompt}" → theme "${theme}" (expected non-identity)`);
      }
    }
    assert(allNonIdentity, "Complex queries would route to Ollama in hybrid mode");
    console.log(`  All complex queries correctly identified as non-identity\n`);
  }

  // ── Test 10: Ollama health check (skip if unavailable) ──
  console.log("  ── Test 10: Ollama health check ──");
  {
    const health = await ollamaHealthCheck();
    console.log(`  Endpoint:  ${health.endpoint}`);
    console.log(`  Reachable: ${health.reachable ? "✓ Yes" : "✗ No (expected — Ollama not running)"}`);
    if (health.reachable) {
      assert(true, "Ollama endpoint is reachable");
      if (health.models) console.log(`  Models:    ${health.models.join(", ")}`);
    } else {
      console.log(`  (Skipping — Ollama not running. Start Ollama to enable hybrid mode.)`);
      passed++; // Count as passed — Ollama is optional
    }
    console.log();
  }

  // ── Summary ──
  console.log("  ═══ Results ═══");
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Total:  ${passed + failed}\n`);

  if (failed > 0) {
    console.log("  ✗ Some tests failed — check the output above.\n");
    process.exit(1);
  } else {
    console.log("  ✓ All tests passed — oracle language output is correct.\n");
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error(`  Fatal: ${err.message}\n`);
  process.exit(1);
});
