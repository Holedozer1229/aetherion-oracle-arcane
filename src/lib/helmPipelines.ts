/**
 * Helm pipeline map — every live rail the main dashboard hooks.
 */

export type PipelineId =
  | "vacuum"
  | "flywheel"
  | "artificial"
  | "horizon"
  | "ledger"
  | "sail"
  | "cosmos"
  | "uruu"
  | "bridge"
  | "compound"
  | "inject"
  | "swap"
  | "claim"
  | "skynt"
  | "excal"
  | "bootstrap"
  | "aetherion-os"
  | "eip"
  | "commitment"
  | "eip-claim"
  | "umbrella"
  | "skynt-btc"
  | "tetra"
  | "wrap"
  | "genesis-loan";

export type HelmStatus = "live-read" | "fail-closed" | "token-live" | "predicted";

export type HelmPipeline = {
  id: PipelineId;
  label: string;
  path: string;
  feed?: string;
  script: string;
  status: HelmStatus;
  blurb: string;
};

export const HELM_PIPELINES: HelmPipeline[] = [
  {
    id: "vacuum",
    label: "Dust vacuum",
    path: "/mind-of-the-cosmos",
    feed: "/treasure/dust-vacuum-status.json",
    script: "npm run vacuum:dust:once",
    status: "live-read",
    blurb: "Own-wallet leftover above live fee. Stock, not a wage.",
  },
  {
    id: "flywheel",
    label: "Uncharted flywheel",
    path: "/mind-of-the-cosmos",
    feed: "/treasure/uncharted-dust-flywheel.json",
    script: "npm run dust:flywheel",
    status: "live-read",
    blurb: "15% gas tank, 85% to the CREATE2 berth.",
  },
  {
    id: "artificial",
    label: "Artificial dust mill",
    path: "/mind-of-the-cosmos",
    feed: "/treasure/artificial-dust.json",
    script: "npm run dust:forge",
    status: "live-read",
    blurb: "Repack the same well. Phantoms never count as profit.",
  },
  {
    id: "horizon",
    label: "Wormhole horizon",
    path: "/live-ledger",
    feed: "/treasure/wormhole-event-horizon.json",
    script: "npm run wormhole:horizon",
    status: "fail-closed",
    blurb: "Own unredeemed VAAs only. Last scan: none.",
  },
  {
    id: "ledger",
    label: "Live mainnet ledger",
    path: "/live-ledger",
    feed: "/treasure/live-mainnet-ledger.json",
    script: "npm run ledger:live",
    status: "live-read",
    blurb: "RPC snapshot + contract atlas + optimize order.",
  },
  {
    id: "sail",
    label: "L1 CREATE2 sail",
    path: "/live-ledger",
    feed: "/treasure/l1-sail-status.json",
    script: "npm run sail:l1",
    status: "fail-closed",
    blurb: "Dock the empty berth. Blocked: operator 0 L1 ETH.",
  },
  {
    id: "cosmos",
    label: "Mind of the Cosmos",
    path: "/mind-of-the-cosmos",
    script: "npm run dust:flywheel",
    status: "live-read",
    blurb: "24/7 helm UI for leftover → tank → berth.",
  },
  {
    id: "uruu",
    label: "URUU token",
    path: "/buy/uruu",
    script: "npm run buy:uruu",
    status: "token-live",
    blurb: "Live ERC-20 on zkSync Era. WETH wrap live. URUU→wURUU custody not live.",
  },
  {
    id: "bridge",
    label: "SphinxOS zkEVM",
    path: "/bridge?mode=mainnet",
    script: "npm run bridge:booty",
    status: "live-read",
    blurb: "Mainnet lattice bridge console.",
  },
  {
    id: "compound",
    label: "Self-fund / day",
    path: "/mind-of-the-cosmos",
    feed: "/treasure/engine-self-fund-day.json",
    script: "npm run self-fund:day",
    status: "live-read",
    blurb: "$17.81 once, then $0/day until new leftover.",
  },
  {
    id: "genesis-loan",
    label: "Genesis loan",
    path: "/genesis-loan",
    feed: "/treasure/genesis-loan-status.json",
    script: "npm run self-fund:genesis-loan",
    status: "live-read",
    blurb: "BIP-322 + BIP-173 · attestation credit + gas facility. Never sweeps 1A1zP1….",
  },
  {
    id: "inject",
    label: "L1 booty inject",
    path: "/black-pearl",
    feed: "/treasure/booty-manifest.json",
    script: "npm run inject:booty",
    status: "fail-closed",
    blurb: "SKYNT genesis inject. Needs vault key + operator gas.",
  },
  {
    id: "swap",
    label: "Booty → SOL",
    path: "/black-pearl",
    script: "npm run swap:booty",
    status: "fail-closed",
    blurb: "Wormhole + Jupiter plan. 137 ETH is not on L1.",
  },
  {
    id: "claim",
    label: "zkStarknet claim",
    path: "/live-ledger",
    feed: "/treasure/zkstarknet-mainnet-claim.json",
    script: "npm run claim:zkstarknet",
    status: "fail-closed",
    blurb: "Proof-ledger claim artifact. Does not mint 137 ETH.",
  },
  {
    id: "skynt",
    label: "SKYNT provenance",
    path: "/token/skynt",
    feed: "/treasure/skynt-provenance-chain.json",
    script: "npm run trace:skynt",
    status: "live-read",
    blurb: "Portfolio 0x5592… has bytecode. Controlling key required.",
  },
  {
    id: "excal",
    label: "EXCAL CREATE2",
    path: "/live-ledger",
    feed: "/treasure/eip7949-excal.json",
    script: "npm run excal:create2",
    status: "predicted",
    blurb: "CamelotScavenger · EIP-7949 · salt 0x7c2bac1d. Factory live. Bytecode pending gas.",
  },
  {
    id: "bootstrap",
    label: "Auto-bootstrap",
    path: "/",
    feed: "/treasure/auto-bootstrap.json",
    script: "npm run bootstrap:auto",
    status: "fail-closed",
    blurb: "Autoscale watchers on NEW leftover only. $1M/72h is not this well.",
  },
  {
    id: "aetherion-os",
    label: "AetherionOS activation",
    path: "/aetherion-os/activate",
    feed: "/treasure/aetherion-os-activation.json",
    script: "npm run aetherion:activate",
    status: "fail-closed",
    blurb: "Ceremony: labs + evidence + helm dry-runs. Live needs operator L1 gas.",
  },
  {
    id: "eip",
    label: "EIP conformance",
    path: "/live-ledger",
    feed: "/treasure/eip-conformance.json",
    script: "npm run eip:console",
    status: "live-read",
    blurb: "EIP-2 low-s · EIP-6 no SELFDESTRUCT · EIP-3326 mainnet · EIP-7949 genesis.",
  },
  {
    id: "commitment",
    label: "Commitment chain",
    path: "/live-ledger",
    feed: "/treasure/commitment-chain.json",
    script: "npm run eip:console",
    status: "live-read",
    blurb: "Posted lock / Sphinx / VAA / AIR. 137 ETH is ledger-only.",
  },
  {
    id: "eip-claim",
    label: "EIP L1→L2 URUU",
    path: "/live-ledger",
    feed: "/treasure/eip-uruu-bridge-claim.json",
    script: "npm run claim:eip-uruu",
    status: "fail-closed",
    blurb: "EIP-2/6/3326/7949 gated WETH deposit + zkSync requestL2Transaction. Wrap not live.",
  },
  {
    id: "umbrella",
    label: "Umbrella backstop",
    path: "/live-ledger",
    feed: "/treasure/umbrella-recovery.json",
    script: "npm run umbrella:deploy",
    status: "predicted",
    blurb: "Own recovery: native zkSync finalize → funded backstop → reserve → socialize. No stranger VAAs.",
  },
  {
    id: "skynt-btc",
    label: "SKYNT as Bitcoin",
    path: "/token/skynt",
    feed: "/treasure/skynt-as-bitcoin.json",
    script: "npm run skynt:btc",
    status: "live-read",
    blurb: "20-byte ledger as EVM / LTC / BCH / OP_RETURN. Costume, not a UTXO.",
  },
  {
    id: "tetra",
    label: "Tetra-PoW EXCAL",
    path: "/exs",
    feed: "/treasure/tetra-pow.json",
    script: "npm run tetra:mine",
    status: "live-read",
    blurb: "CPU-mineable ledger EXCAL. Not 1-to-1 BTC. Satoshi genesis attested, never swept. Not the L1 ERC-20.",
  },
  {
    id: "wrap",
    label: "WETH wrap",
    path: "/wrap",
    feed: "/treasure/wrap-live.json",
    script: "npm run wrap:live",
    status: "token-live",
    blurb: "Canonical L1 WETH deposit/withdraw is live. URUU→wURUU custody wrap is not.",
  },
];

export const HELM_REQUIRED_SCRIPTS = [
  "vacuum:dust:once",
  "dust:flywheel",
  "dust:forge",
  "wormhole:horizon",
  "ledger:live",
  "sail:l1",
  "buy:uruu",
  "bridge:booty",
  "self-fund:day",
  "self-fund:genesis-loan",
  "inject:booty",
  "swap:booty",
  "claim:zkstarknet",
  "trace:skynt",
  "excal:create2",
  "bootstrap:auto",
  "aetherion:activate",
  "eip:console",
  "claim:eip-uruu",
  "umbrella:deploy",
  "skynt:btc",
  "tetra:mine",
  "wrap:live",
] as const;

export function helmPipelineById(id: PipelineId): HelmPipeline | undefined {
  return HELM_PIPELINES.find((p) => p.id === id);
}

export type FeedHint = { label: string; value: string };

export function parseFeedHint(label: string, fallback: string, json: Record<string, unknown>): FeedHint {
  const honesty = json.honesty as { usdPerDryRun?: number; ownUnredeemedFound?: boolean } | undefined;
  const totals = json.totals as { nativeUsd?: number; vacuumWellUsd?: number } | undefined;
  const usd =
    (typeof json.extractableUsd === "number" && json.extractableUsd) ||
    (typeof json.usdPerDryRun === "number" && json.usdPerDryRun) ||
    (typeof honesty?.usdPerDryRun === "number" && honesty.usdPerDryRun) ||
    (typeof totals?.nativeUsd === "number" && totals.nativeUsd) ||
    (typeof totals?.vacuumWellUsd === "number" && totals.vacuumWellUsd) ||
    (typeof json.usd === "number" && json.usd);
  if (typeof usd === "number") return { label, value: `$${usd.toFixed(2)}` };

  if (json.kind === "aetherion-os-activation") {
    const c = json.checklist as Record<string, boolean> | undefined;
    const labs = c ? [c.unityField, c.wormhole, c.erEpr, c.chipsetLabs].filter(Boolean).length : 0;
    return { label, value: `${json.verdict ?? "?"} · ${labs}/4 labs · ${String(json.mode ?? "dry-run")}` };
  }
  if (json.broadcast === "FAIL_CLOSED" || json.berthEmpty === true) {
    const blockers = Array.isArray(json.blockers) ? json.blockers.join(", ") : "fail-closed";
    return { label, value: String(blockers || "fail-closed") };
  }
  if (honesty?.ownUnredeemedFound === false) {
    return { label, value: "0 own VAAs" };
  }
  if (typeof json.stockUsd === "number" && json.kind === "auto-bootstrap") {
    const replicas = (json.autoscale as { replicas?: number } | undefined)?.replicas ?? 1;
    return { label, value: `$${json.stockUsd.toFixed(2)} · ${replicas} replica` };
  }
  if (json.kind === "eip-conformance") {
    return { label, value: "EIP-2 · EIP-6 · EIP-3326 · EIP-7949" };
  }
  if (json.kind === "commitment-chain") {
    const air = json.air as { satisfied?: string } | undefined;
    return { label, value: `AIR ${air?.satisfied ?? "12/12"} · ledger solvency` };
  }
  if (json.kind === "wrap-live") {
    const weth = json.weth as { live?: boolean } | undefined;
    const uruu = json.uruu as { custodyWrapLive?: boolean } | undefined;
    return {
      label,
      value: `WETH ${weth?.live ? "live" : "?"} · URUU wrap ${uruu?.custodyWrapLive ? "live" : "not live"}`,
    };
  }
  if (json.kind === "tetra-pow") {
    const height = typeof json.height === "number" ? json.height : 0;
    const supply = typeof json.supply === "number" ? json.supply : 0;
    const satoshi = json.satoshi as { neverSweep?: boolean } | undefined;
    return {
      label,
      value: `h${height} · ${supply} EXCAL · not BTC · satoshi ${satoshi?.neverSweep ? "attest" : "?"}`,
    };
  }
  if (json.kind === "skynt-as-bitcoin") {
    const btc = json.bitcoin as { p2pkh?: string } | undefined;
    const probe = json.probe as { p2pkhSats?: number } | undefined;
    const live = json.witnessLive as { opReturnSkyntTxCount?: number } | undefined;
    const chains = json.chains as { closestFamily?: string; liveHits?: number } | undefined;
    const addr = btc?.p2pkh ?? "base58 costume";
    const op = typeof live?.opReturnSkyntTxCount === "number" ? ` · OP_RETURN ${live.opReturnSkyntTxCount} txs` : "";
    const fam = chains?.closestFamily ? ` · ${chains.closestFamily}` : "";
    const hits = typeof chains?.liveHits === "number" ? ` · ${chains.liveHits} live` : "";
    if (typeof probe?.p2pkhSats === "number") {
      return { label, value: `${addr} · ${probe.p2pkhSats} sats${op}${fam}${hits}` };
    }
    return { label, value: `${addr}${op}${fam}${hits}` };
  }
  if (json.kind === "umbrella-recovery") {
    return { label, value: `${json.broadcast ?? "FAIL_CLOSED"} · ${(json.hierarchy as string[] | undefined)?.join("→") ?? "backstop"}` };
  }
  if (json.kind === "eip-uruu-bridge-claim") {
    const gates = Array.isArray(json.gates)
      ? json.gates.filter((g) => typeof g === "object" && g !== null && "ok" in g && (g as { ok?: boolean }).ok)
          .length
      : 0;
    return { label, value: `${gates}/4 EIP · ${String(json.broadcast ?? "FAIL_CLOSED")}` };
  }
  if (typeof json.predicted === "string" && json.predicted.startsWith("0x")) {
    const code = json.predictedHasCode ? "live" : "predicted";
    return { label, value: `${code} ${json.predicted.slice(0, 8)}…` };
  }
  const note = typeof json.note === "string" ? json.note : fallback;
  return { label, value: note.slice(0, 72) };
}
