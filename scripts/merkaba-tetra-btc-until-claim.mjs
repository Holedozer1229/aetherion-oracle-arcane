#!/usr/bin/env node
/**
 * Mine Tetra-PoW + Merkaba-bound BTC header hunt until qualifying hash or cap.
 * Claim via submitblock when BTC_MINE_LIVE=1 + BITCOIN_RPC + valid find.
 *
 *   npm run mine:merkaba-tetra-btc
 *   MAX_ROUNDS=20 HASHES_PER_ROUND=1000000 npm run mine:merkaba-tetra-btc
 *   BTC_MINE_LIVE=1 BITCOIN_RPC=http://user:pass@127.0.0.1:8332 npm run mine:merkaba-tetra-btc
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  runMerkabaTetraBtcUntilClaim,
  MERKABA_TETRA_BTC_HONESTY,
} from "../src/lib/merkabaTetraBtcUntilClaim.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/merkaba-tetra-btc-claim.json");

const MAX_ROUNDS = Number(process.env.MAX_ROUNDS || 10);
const HASHES_PER_ROUND = Number(process.env.HASHES_PER_ROUND || 500_000);
const LIVE = process.env.BTC_MINE_LIVE === "1";
const RPC = process.env.BITCOIN_RPC ?? "";
const BITS_OVERRIDE = process.env.BTC_BITS_OVERRIDE
  ? Number(process.env.BTC_BITS_OVERRIDE)
  : undefined;

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA × TETRA-POW → BTC until qualifying hash → claim       ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_TETRA_BTC_HONESTY);
  console.log("");
  console.log(`max rounds: ${MAX_ROUNDS} · hashes/round: ${HASHES_PER_ROUND}`);
  console.log(`live claim: ${LIVE && RPC ? "yes" : "no (dry-run)"}`);
  if (BITS_OVERRIDE) console.log(`bits override: 0x${BITS_OVERRIDE.toString(16)} (demo)`);
  console.log("");

  const result = await runMerkabaTetraBtcUntilClaim({
    maxRounds: MAX_ROUNDS,
    hashesPerRound: HASHES_PER_ROUND,
    liveSubmit: LIVE,
    rpcUrl: RPC || undefined,
    bitsOverride: BITS_OVERRIDE,
  });

  for (const r of result.rounds) {
    console.log(
      `round ${r.round} · tetra ${r.tetraTipHash.slice(0, 12)}… · merkaba ${r.merkabaDigestHex.slice(0, 12)}… · tried ${r.btc.hashesTried} · found ${r.btc.found}`,
    );
  }

  console.log("");
  console.log(`total hashes: ${result.totalHashesTried}`);
  console.log(`found: ${result.found}`);
  console.log(`claim status: ${result.claim.status}`);
  if (result.claim.minerAddress) {
    console.log(`miner: ${result.claim.minerAddress}`);
    console.log(`subsidy: ${result.claim.subsidyBtc} BTC (if network accepts)`);
  }
  if (result.claim.headerHash) {
    console.log(`header: ${result.claim.headerHash}`);
    console.log(`merkaba verified: ${result.claim.merkabaMatchesDualSha256}`);
  }
  if (result.claim.submitError) console.log(`submit: ${result.claim.submitError}`);

  writeFileSync(OUT, `${JSON.stringify(result, null, 2)}\n`);
  console.log(`\nWrote ${OUT}`);

  process.exit(result.found && result.claim.status === "BLOCK_ACCEPTED" ? 0 : result.found ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
