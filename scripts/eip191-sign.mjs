#!/usr/bin/env node
/**
 * Build and sign EIP-191 payloads (v0x45 personal + optional v0x00 validator-bound).
 *
 *   npm run eip191:sign
 *   npm run eip191:sign -- --apply
 *   npm run eip191:sign -- --message "custom text" --apply
 *
 * Signs with GAS_EXPORT_PRIVATE_KEY (export wallet 0x0a8Fc6…).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { privateKeyToAccount } from "viem/accounts";
import {
  buildEip191DataPayload,
  buildEip191MessagePayload,
  buildWalletAttestationMessage,
  verifyEip191Signature,
} from "../src/lib/crypto/eip191.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/eip191-signature.json");
const WALLET_PROFOUND = join(ROOT, "public/treasure/surprise/wallet-profound.json");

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

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function main() {
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  const pk = process.env.GAS_EXPORT_PRIVATE_KEY ?? process.env.EXPORT_SENDER_PRIVATE_KEY;
  if (!pk) {
    console.error("Set GAS_EXPORT_PRIVATE_KEY in .env.chronoloan");
    process.exit(1);
  }

  const account = privateKeyToAccount(pk.startsWith("0x") ? pk : `0x${pk}`);
  const wallet = account.address;

  let seal = "unknown";
  if (existsSync(WALLET_PROFOUND)) {
    const wp = JSON.parse(readFileSync(WALLET_PROFOUND, "utf8"));
    seal = wp.retrocausal?.seal ?? wp.binding?.walletSeal ?? seal;
  }

  const customMsg = arg("--message", null);
  const message =
    customMsg ??
    buildWalletAttestationMessage({
      wallet,
      seal,
      binding: "137-proof-ledger-not-l1-wei",
    });

  const msgPayload = buildEip191MessagePayload(message);
  const dataPayload = buildEip191DataPayload(wallet, msgPayload.hash);

  console.log("EIP-191 SIGN");
  console.log("═".repeat(60));
  console.log(`signer · ${wallet}`);
  console.log(`v0x45 hash · ${msgPayload.hash}`);
  console.log(`v0x00 hash · ${dataPayload.hash}`);
  console.log("");

  const signaturePersonal = await account.signMessage({ message });
  const signatureData = await account.sign({ hash: dataPayload.hash });

  const okPersonal = await verifyEip191Signature({
    message,
    signature: signaturePersonal,
    expectedAddress: wallet,
  });
  const okData = await verifyEip191Signature({
    message: msgPayload.hash,
    signature: signatureData,
    expectedAddress: wallet,
    version: 0x00,
    intendedValidator: wallet,
  });

  const artifact = {
    kind: "eip191-signature",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    signer: wallet,
    message,
    personal: {
      eip191: {
        version: 0x45,
        versionLabel: msgPayload.versionLabel,
        messagePreview: message.slice(0, 120) + (message.length > 120 ? "…" : ""),
        payloadHex: msgPayload.payloadHex,
        hash: msgPayload.hash,
      },
      signature: signaturePersonal,
      verifiedLocally: okPersonal,
    },
    validatorBound: {
      eip191: {
        version: 0x00,
        versionLabel: dataPayload.versionLabel,
        intendedValidator: wallet,
        messagePreview: `hash:${msgPayload.hash.slice(0, 18)}…`,
        payloadHex: dataPayload.payloadHex,
        hash: dataPayload.hash,
      },
      signature: signatureData,
      verifiedLocally: okData,
    },
    honesty: {
      notL1Mint: true,
      not137EthClaim: true,
      note: "EIP-191 signatures attest wallet intent. They do not mint L1 ETH or bridge 137 proof-ledger.",
    },
  };

  console.log("── v0x45 Ethereum Signed Message ──");
  console.log(`  signature · ${signaturePersonal}`);
  console.log(`  verified  · ${okPersonal}`);
  console.log("");
  console.log("── v0x00 intendedValidator = self ──");
  console.log(`  signature · ${signatureData}`);
  console.log(`  verified  · ${okData}`);

  if (process.argv.includes("--apply")) {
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
