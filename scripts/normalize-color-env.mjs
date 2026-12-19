#!/usr/bin/env node
/**
 * Cross-platform runner normalizing NO_COLOR vs FORCE_COLOR before invoking Vitest or other CLI tools.
 * Replaces bash-only invocation so `npm test` works on Windows, macOS, and Linux.
 */
import { spawnSync } from "node:child_process";

const [, , command, ...args] = process.argv;
if (!command) {
  console.error("Usage: node scripts/normalize-color-env.mjs <command> [...args]");
  process.exit(1);
}

const env = { ...process.env };
if (env.NO_COLOR) {
  delete env.FORCE_COLOR;
}

const resolvedCommand =
  process.platform === "win32" && !command.endsWith(".cmd") && !command.endsWith(".exe")
    ? `${command}.cmd`
    : command;

const result = spawnSync(resolvedCommand, args, {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
