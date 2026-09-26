#!/usr/bin/env node
/**
 * Locate Treasure Island via revel-helix DNA pattern.
 *
 *   npm run treasure:island
 *   npm run treasure:island -- --apply
 *
 * Reads treasure map + chronoloan + spectral proofs; writes
 * public/treasure/treasure-island.json. Does not move funds.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildRevelHelixArtifact,
  revelHelixTraceLines,
  REVEL_HELIX_PATH,
} from "../src/lib/qai/revelHelixTreasure.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", REVEL_HELIX_PATH.replace(/^\//, ""));

async function main() {
  const apply = process.argv.includes("--apply");
  const artifact = buildRevelHelixArtifact(join(ROOT, "public"));

  for (const line of revelHelixTraceLines(join(ROOT, "public"))) {
    console.log(line);
  }

  if (apply) {
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
    console.log("");
    console.log(`wrote ${OUT}`);
  } else {
    console.log("");
    console.log("(dry-run — pass --apply to write artifact)");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
