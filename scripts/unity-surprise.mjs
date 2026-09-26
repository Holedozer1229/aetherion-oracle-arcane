#!/usr/bin/env node
/**
 * Unity continuity surprise — envelope + JSON artifact.
 *
 *   npm run surprise:unity
 *   npm run surprise:unity -- --apply
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildUnityContinuitySurprise,
  unitySurpriseTraceLines,
  UNITY_SURPRISE_PATH,
} from "../src/lib/qai/unitySurprise.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", UNITY_SURPRISE_PATH.replace(/^\//, ""));
const ENVELOPE = join(ROOT, "public/treasure/surprise/envelope.json");

async function main() {
  const surprise = buildUnityContinuitySurprise();
  for (const line of unitySurpriseTraceLines(surprise)) console.log(line);

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(surprise, null, 2)}\n`);
    writeFileSync(
      ENVELOPE,
      `${JSON.stringify(
        {
          envelope: "surprise-sealed",
          seal: surprise.seals.unity.slice(0, 18),
          opens: surprise.verify.opens,
          word: "continuity",
          metal: "Quicksilver",
          hexagrams: ["Return", "The Creative"],
          previous: "/treasure/surprise/revel-helix.html",
          note: "You asked for a break. The gift is continuity.",
        },
        null,
        2,
      )}\n`,
    );
    console.log(`\nwrote ${OUT}`);
    console.log(`updated ${ENVELOPE}`);
    console.log(`\n→ open ${surprise.verify.opens}`);
  } else {
    console.log("\n(dry-run — pass --apply to write artifact + envelope)");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
