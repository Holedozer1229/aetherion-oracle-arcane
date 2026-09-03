#!/usr/bin/env node
/**
 * Bridge 137.190325 ETH proof-ledger — honest rails by representation.
 *
 *   npm run bridge:137 -- --as weth
 *   npm run bridge:137 -- --as stark --dest 0x0a8Fc6…
 *
 * Does NOT mint L1 wei. Records attestation + rail blockers.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import {
  buildBridge137Artifact,
} from "../src/lib/qai/bridge137.ts";
import { EXCAL_CREATE2_PREDICTED } from "../src/lib/eip7949Excal.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/bridge-137.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const EXPORT = "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5";

const AS_VALUES = new Set(["proof", "weth", "stark", "chronoloan", "gas"]);

function parseArgs() {
  const asIdx = process.argv.indexOf("--as");
  const destIdx = process.argv.indexOf("--dest");
  const as = (asIdx >= 0 ? process.argv[asIdx + 1] : "proof") ?? "proof";
  const dest = destIdx >= 0 ? process.argv[destIdx + 1] : TREASURE_VAULT;
  return { as, dest };
}

async function main() {
  const { as, dest } = parseArgs();
  if (!AS_VALUES.has(as)) {
    console.error(`Unknown --as ${as}. Use: proof | weth | stark | chronoloan | gas`);
    process.exitCode = 1;
    return;
  }

  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const [excalCode, vaultWei, exportWei] = await Promise.all([
    client.getCode({ address: EXCAL_CREATE2_PREDICTED }),
    client.getBalance({ address: TREASURE_VAULT }),
    client.getBalance({ address: EXPORT }),
  ]);

  const artifact = buildBridge137Artifact({
    as,
    excalHasCode: !!excalCode && excalCode !== "0x",
    destination: dest,
    vaultL1Wei: vaultWei,
    exportL1Wei: exportWei,
  });

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);

  console.log("BRIDGE 137 ETH");
  console.log(`as · ${as}`);
  console.log(`amount · ${artifact.amountEth} ETH (proof-ledger)`);
  console.log(`destination · ${dest}`);
  console.log(`EXCAL · ${EXCAL_CREATE2_PREDICTED} code=${artifact.excalHasCode}`);
  console.log(`vault L1 · ${formatEther(vaultWei)} ETH`);
  console.log(`export L1 · ${formatEther(exportWei)} ETH`);
  console.log(`attestation · ${artifact.attestationHash}`);
  console.log(`broadcast · ${artifact.broadcast}`);
  for (const b of artifact.blockers) console.log(`  blocker · ${b}`);
  console.log("");
  console.log(artifact.honesty.note);
  console.log(`artifact · ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
