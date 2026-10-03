#!/usr/bin/env node
/**
 * The pirate surprise — booty seal + optional L1 inscription.
 *
 *   npm run surprise:pirate
 *   npm run surprise:pirate -- --apply
 *   npm run surprise:pirate -- --verify
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  hexToString,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import {
  buildPirateSurprise,
  pirateSurpriseTraceLines,
  pirateSurpriseSeal,
  PIRATE_SURPRISE_PATH,
  PIRATE_INSCRIPTION_WEI,
} from "../src/lib/qai/pirateSurprise.ts";
import { stringToHex } from "viem";
import { resolveGasOperatorKey } from "./lib/resolve-bridge-key.mjs";
import { guardEthereumMainnetRpc } from "./lib/mainnet-guard.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", PIRATE_SURPRISE_PATH.replace(/^\//, ""));
const ENVELOPE = join(ROOT, "public/treasure/surprise/envelope.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq < 0) continue;
    let val = t.slice(eq + 1);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[t.slice(0, eq)] = val;
  }
  return out;
}

async function main() {
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  let surprise = buildPirateSurprise();

  if (process.argv.includes("--verify")) {
    const tx = surprise.l1.txHash;
    if (!tx) {
      console.error("No L1 tx — run --apply first");
      process.exit(1);
    }
    const client = await guardEthereumMainnetRpc(RPC);
    const onchain = await client.getTransaction({ hash: tx });
    const calldata = hexToString(onchain.input);
    const recomputed = pirateSurpriseSeal({
      canonicalBootyEth: surprise.booty.canonicalEth,
      vault: surprise.seals.vault,
      davyJonesProofHash: surprise.seals.davyJonesProof,
      jForwardEth: surprise.booty.jForwardEth,
      jBackwardEth: surprise.booty.jBackwardEth,
      unitySeal: surprise.seals.unity,
      conserved: surprise.booty.conserved,
    });
    const sealOk = calldata.includes(surprise.seals.pirate.slice(2));
    console.log("PIRATE SURPRISE VERIFY");
    console.log(`tx · ${tx}`);
    console.log(`recomputed seal · ${recomputed}`);
    console.log(`artifact seal  · ${surprise.seals.pirate}`);
    console.log(`seal match · ${recomputed === surprise.seals.pirate}`);
    console.log(`calldata contains seal · ${sealOk}`);
    if (recomputed !== surprise.seals.pirate || !sealOk) process.exit(1);
    return;
  }

  for (const line of pirateSurpriseTraceLines(surprise)) console.log(line);

  if (process.argv.includes("--apply")) {
    const client = await guardEthereumMainnetRpc(RPC);
    const signer = await resolveGasOperatorKey(client);
    if (!signer) {
      console.error("\nSet GAS_EXPORT_PRIVATE_KEY for L1 inscription");
      process.exit(1);
    }

    const balance = await client.getBalance({ address: signer.address });
    const gasLimit = 100_000n;
    const block = await client.getBlock();
    const baseFee = block.baseFeePerGas ?? 30_000_000_000n;
    const need = PIRATE_INSCRIPTION_WEI + (baseFee * gasLimit * 12n) / 10n;

    if (balance < need) {
      console.error(`\nrefused: need ${formatEther(need)} ETH, have ${formatEther(balance)}`);
      process.exit(1);
    }

    const account = privateKeyToAccount(signer.privateKey);
    const walletClient = createWalletClient({
      account,
      chain: mainnet,
      transport: http(RPC),
    });
    const data = stringToHex(surprise.l1.calldataPreview);
    const fees = await client.estimateFeesPerGas();
    const maxFeePerGas = fees.maxFeePerGas ?? baseFee * 2n;
    const maxPriorityFeePerGas =
      fees.maxPriorityFeePerGas && fees.maxPriorityFeePerGas < maxFeePerGas
        ? fees.maxPriorityFeePerGas
        : maxFeePerGas / 2n;

    console.log("\n· inscribing pirate surprise on L1 (137190325 wei booty echo)…");
    const txHash = await walletClient.sendTransaction({
      to: account.address,
      value: PIRATE_INSCRIPTION_WEI,
      data,
      gas: gasLimit,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce: await client.getTransactionCount({ address: account.address }),
    });

    const receipt = await client.waitForTransactionReceipt({ hash: txHash, timeout: 300_000 });
    surprise.l1 = {
      attempted: true,
      txHash,
      blockNumber: receipt.blockNumber.toString(),
      explorer: `https://etherscan.io/tx/${txHash}`,
      inscriptionWei: PIRATE_INSCRIPTION_WEI.toString(),
      calldataPreview: surprise.l1.calldataPreview,
      note: `Pirate surprise inscribed at block ${receipt.blockNumber}. 137190325 wei self-transfer; seal in calldata.`,
    };
    surprise.updatedAt = new Date().toISOString();
    console.log(`\n✓ plunder sealed · ${surprise.l1.explorer}`);
  } else {
    console.log("\n(dry-run — pass --apply to write artifact + envelope + optional L1 inscription)");
  }

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(surprise, null, 2)}\n`);
    writeFileSync(
      ENVELOPE,
      `${JSON.stringify(
        {
          envelope: "surprise-sealed",
          seal: surprise.seals.pirate.slice(0, 18),
          opens: surprise.verify.opens,
          word: "plunder",
          metal: "Iron",
          hexagrams: ["Abundance", "The Well"],
          previous: "/treasure/surprise/unity-continuity.html",
          note: "The chest opens — booty conserved, not minted.",
        },
        null,
        2,
      )}\n`,
    );
    console.log(`\nwrote ${OUT}`);
    console.log(`updated ${ENVELOPE}`);
    console.log(`\n→ open ${surprise.verify.opens}`);
  } else {
    writeFileSync(OUT, `${JSON.stringify(surprise, null, 2)}\n`);
    console.log(`\nwrote ${OUT}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
