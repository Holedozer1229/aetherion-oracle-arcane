#!/usr/bin/env node
/**
 * Verify user-uploaded deploy bundle claims against L1 reality.
 *
 *   npm run upload:verify
 *
 * Reads optional UPLOAD_DIR (default: ~/.cursor/projects/workspace/uploads).
 * Never writes private keys to the artifact.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { caduceusMainkeySummary } from "../src/lib/qai/caduceusMainkey.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/upload-bundle-verification.json");
const UPLOAD_DIR =
  process.env.UPLOAD_DIR ??
  join(process.env.HOME ?? "/home/ubuntu", ".cursor/projects/workspace/uploads");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

const WATCH = [
  "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5",
  "0x3926D881A97bDEC33F490fB19aE39143C47Cda0e",
  "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A",
  "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
];

function loadJson(name) {
  const p = join(UPLOAD_DIR, name);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

function listUploads() {
  if (!existsSync(UPLOAD_DIR)) return [];
  return readdirSync(UPLOAD_DIR).filter((f) =>
    /\.(json|py|js|c|cpp|h|pdf)$/i.test(f),
  );
}

async function onChainCheck(client, address) {
  const [code, balance] = await Promise.all([
    client.getCode({ address }),
    client.getBalance({ address }),
  ]);
  return {
    address,
    hasCode: Boolean(code && code !== "0x"),
    codeBytes: code && code !== "0x" ? (code.length - 2) / 2 : 0,
    balanceEth: Number(formatEther(balance)),
  };
}

function parseMainnetReport(report) {
  if (!report?.deployments?.ethereum?.contracts) return [];
  return Object.entries(report.deployments.ethereum.contracts).map(([name, c]) => ({
    name,
    address: c.address,
    txHash: c.tx_hash ?? c.txHash ?? null,
    claimedStatus: c.status,
  }));
}

async function main() {
  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });

  const mainnetReport =
    loadJson("MAINNET_DEPLOYMENT_REPORT_8b32.json") ??
    loadJson("MAINNET_DEPLOYMENT_REPORT.json");
  const devReport = loadJson("DEPLOYMENT_REPORT_b735.json");

  const claimedContracts = [
    ...parseMainnetReport(mainnetReport),
    ...parseMainnetReport(devReport),
  ];

  const uniqueClaimed = [...new Map(claimedContracts.map((c) => [c.address?.toLowerCase(), c])).values()];

  const contractChecks = [];
  for (const c of uniqueClaimed) {
    if (!c.address || !c.address.startsWith("0x") || c.address.length !== 42) {
      contractChecks.push({ ...c, onChain: null, verdict: "invalid_address_format" });
      continue;
    }
    const onChain = await onChainCheck(client, c.address);
    contractChecks.push({
      ...c,
      onChain,
      verdict: onChain.hasCode ? "code_present" : "no_code_simulated_or_not_deployed",
    });
  }

  const walletChecks = await Promise.all(WATCH.map((a) => onChainCheck(client, a)));

  const caduceus = caduceusMainkeySummary(3);
  const caduceusBalances = await Promise.all(
    caduceus.accounts.map(async (a) => ({
      ...a,
      ...(await onChainCheck(client, a.address)),
    })),
  );

  const artifact = {
    kind: "upload-bundle-verification",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    uploadDir: UPLOAD_DIR,
    uploadFileCount: listUploads().length,
    uploadFilesSample: listUploads().slice(0, 20),
    caduceusMainkey: {
      constantHex: caduceus.constantHex,
      entropyHex: caduceus.entropyHex,
      mnemonicWordCount: caduceus.mnemonicWordCount,
      accounts: caduceusBalances.map(({ index, path, address, balanceEth, hasCode }) => ({
        index,
        path,
        address,
        balanceEth,
        hasCode,
      })),
    },
    claimedContracts: contractChecks,
    watchWallets: walletChecks,
    findings: {
      mainnetReportSimulated:
        contractChecks.filter((c) => c.verdict === "no_code_simulated_or_not_deployed").length > 0,
      skynetBridgeClaimed: uniqueClaimed.find((c) => c.name === "SkynetBridge")?.address ?? null,
      gasExportWallet: walletChecks.find((w) =>
        w.address.toLowerCase() === "0x0a8fc6a8115f7f328d7272cc51bbd13fd138aea5",
      ),
      gasOperatorWallet: walletChecks.find((w) =>
        w.address.toLowerCase() === "0x3926d881a97bdec33f490fb19ae39143c47cda0e",
      ),
    },
    honesty: {
      deployScriptsAreSimulatedUnlessCodeOnChain: true,
      proofLedger137EthNotSpendableL1: true,
      nextStepForCreate2:
        "Set GAS_EXPORT_PRIVATE_KEY for 0x0a8Fc6… (~0.00178 ETH) then npm run gas:use -- --apply",
    },
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("UPLOAD BUNDLE VERIFICATION");
  console.log(`uploads · ${artifact.uploadFileCount} files`);
  console.log(`artifact · ${OUT}`);
  console.log("");
  for (const w of walletChecks) {
    console.log(`  ${w.address} · ${w.balanceEth} ETH · code=${w.hasCode}`);
  }
  console.log("");
  for (const c of contractChecks.slice(0, 8)) {
    console.log(`  ${c.name} · ${c.address} · ${c.verdict}`);
  }
  console.log("");
  console.log(artifact.honesty.nextStepForCreate2);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
