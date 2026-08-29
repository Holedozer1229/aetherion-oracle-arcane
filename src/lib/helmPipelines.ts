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
  | "compound";

export type HelmPipeline = {
  id: PipelineId;
  label: string;
  path: string;
  feed?: string;
  script: string;
  status: "live-read" | "fail-closed" | "token-live" | "predicted";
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
    path: "/token/uruu",
    script: "npm run buy:uruu",
    status: "token-live",
    blurb: "Live ERC-20 on zkSync Era. Wrap/curve not live.",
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
];

export function helmPipelineById(id: PipelineId): HelmPipeline | undefined {
  return HELM_PIPELINES.find((p) => p.id === id);
}
