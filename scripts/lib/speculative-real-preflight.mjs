/**
 * Shared preflight helper for scripts when SPECULATIVE_REAL=1.
 */
import { requireSpeculativeRealPreflight, isSpeculativeRealMode } from "../../src/lib/qai/speculativeReal.ts";

export function assertSpeculativeRealPreflight(options = {}) {
  const { minimumPhase = "I", label = "script", bootstrap = false } = options;

  if (!isSpeculativeRealMode()) return { ok: true, blockers: [] };
  if (process.env.SPECULATIVE_REAL_ORCHESTRATOR === "1") {
    return { ok: true, blockers: [] };
  }

  const result = requireSpeculativeRealPreflight({ minimumPhase });

  if (!result.ok && bootstrap) {
    console.log(`⚠ SPECULATIVE_REAL=1 — ${label}: preflight not met (bootstrap mode, continuing)`);
    for (const b of result.blockers) console.log(`  - ${b}`);
    return result;
  }

  if (!result.ok) {
    console.error(`FAIL_CLOSED — SPECULATIVE_REAL=1 requires attestation preflight for ${label}:`);
    for (const b of result.blockers) console.error(`  - ${b}`);
    console.error("Run: npm run speculative:real");
    process.exit(1);
  }

  if (result.artifact) {
    console.log(`✓ Speculative-real preflight OK — verdict ${result.artifact.operationalVerdict}`);
  }

  return result;
}
