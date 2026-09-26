#!/usr/bin/env node
/**
 * Unity Field lab — symbolic math trace + JSON artifact.
 *
 *   npm run unity:field
 *   npm run unity:field -- --apply
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildUnityFieldArtifact } from "../src/lib/qai/unityField.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/unity-field.json");

const artifact = buildUnityFieldArtifact();

for (const line of artifact.trace) {
  console.log(line);
}

if (process.argv.includes("--apply")) {
  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("");
  console.log(`wrote ${OUT}`);
} else {
  console.log("");
  console.log("(dry-run — pass --apply to write artifact)");
}

if (!artifact.verification.unityHolds) process.exit(1);
