#!/usr/bin/env node
/**
 * ER=EPR Digital Physics — see and say.
 * Runs fold ledger + tetra tip + EPR pair + wormhole attestation + P2P bind pipeline.
 * Prints honest "what you see" and "what we say" verdict.
 *
 *   npm run er-epr:see-and-say
 *   SEED=my-seed npm run er-epr:see-and-say
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildErEprDigitalPhysicsArtifact,
  erEprDigitalPhysicsTraceLines,
  ER_EPR_DIGITAL_PHYSICS_ARTIFACT_PATH,
} from "../src/lib/qai/erEprDigitalPhysics.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", ER_EPR_DIGITAL_PHYSICS_ARTIFACT_PATH.replace(/^\//, ""));
const seed = process.env.SEED ?? "er-epr-digital-physics-demo";

function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  ER=EPR DIGITAL PHYSICS — SEE AND SAY                            ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("Honesty: formal lab constraint unification — NOT physical ER=EPR proof.");
  console.log("         NOT crypto break. NOT mining shortcut.");
  console.log("");

  const lines = erEprDigitalPhysicsTraceLines(seed);
  for (const line of lines) console.log(line);

  const artifact = buildErEprDigitalPhysicsArtifact(seed);
  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("");
  console.log(`Evidence JSON → ${OUT}`);
  console.log(`Verdict · ${artifact.say.verdict}`);
  console.log(`Not-claims · ${artifact.say.notClaims.join(", ")}`);
  console.log(`SOLVED · ${artifact.solved ? "yes" : "no"}`);

  if (!artifact.solved) process.exit(1);
}

main();
