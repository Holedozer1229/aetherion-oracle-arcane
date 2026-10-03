#!/usr/bin/env node
/**
 * Chronoloan daemon — regal court-hour micro-draws (12×/day UTC).
 *
 *   npm run chronoloan:daemon
 *   CHRONOLOAN_MODE=micro npm run chronoloan:daemon
 */
import { spawn } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODE = process.env.CHRONOLOAN_MODE ?? "regal";
const INTERVAL_MS = Number(process.env.CHRONOLOAN_INTERVAL_MS ?? 2 * 60 * 60 * 1000); // 2h default

function tick() {
  const child = spawn(
    "npx",
    ["--yes", "tsx", join(ROOT, "scripts/chronoloan-draw.mjs"), "--apply", "--mode", MODE],
    { stdio: "inherit", cwd: ROOT },
  );
  child.on("exit", (code) => {
    console.log(`[chronoloan-daemon] tick exit ${code ?? 0} · next in ${INTERVAL_MS / 1000}s`);
  });
}

console.log(`[chronoloan-daemon] mode=${MODE} interval=${INTERVAL_MS}ms`);
tick();
setInterval(tick, INTERVAL_MS);
