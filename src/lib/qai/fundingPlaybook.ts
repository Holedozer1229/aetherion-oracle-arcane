/**
 * AQAI funding & manufacturing playbook — Soft Silicon → fabless scale.
 * Assessment + outreach metadata for /chipset lab. Not a fabricated-die claim.
 */

export const CAPITAL_VERDICT = {
  path: "Fabless · Soft Silicon → FPGA → MPW → EDGE chiplet",
  reject: ["Own a fab / IDM", "Token treasury as silicon CapEx"],
  ask: "$1.5M SAFE pre-seed (illustrative)",
  useOfFunds: [
    { pct: 40, item: "RTL / FPGA bring-up" },
    { pct: 25, item: "MPW / PDK / package" },
    { pct: 20, item: "Grants / BD / pilots" },
    { pct: 15, item: "Ops / legal / entity" },
  ],
} as const;

export const CAPITAL_OPTIONS = [
  {
    rank: 1,
    name: "Fabless + MPW shuttle",
    capex: "$0.5–5M to first test chips",
    fit: "Best for first silicon",
  },
  {
    rank: 2,
    name: "FPGA Soft Silicon product first",
    capex: "<$200k",
    fit: "Best wedge — API already live",
  },
  {
    rank: 3,
    name: "Chiplet / OSAT partners",
    capex: "$5–30M",
    fit: "Scale after MPW",
  },
  {
    rank: 4,
    name: "Own fab / IDM",
    capex: "$B+",
    fit: "Reject",
  },
] as const;

export const MANUFACTURING_GATES = [
  { id: "G0", name: "Soft Silicon", status: "live", exit: "CAD.* encode/decode + seal digest" },
  { id: "G1", name: "Entity & compliance", status: "todo", exit: "Corp + SAFE templates + EAR screen" },
  { id: "G2", name: "FPGA prototype", status: "todo", exit: "Seal round-trip on wire" },
  { id: "G3", name: "Foundry / PDK", status: "todo", exit: "Shuttle slot + DRC-clean EDGE subset" },
  { id: "G4", name: "First silicon (MPW)", status: "todo", exit: "Parts match Soft Silicon opcodes" },
  { id: "G5", name: "Pilot LOIs", status: "todo", exit: "3 paid pilots or binding LOIs" },
  { id: "G6", name: "Production global scale", status: "todo", exit: "Repeatable EDGE yield + revenue" },
] as const;

export const GRANT_TARGETS = [
  { id: "G-NSF-SBIR", name: "NSF SBIR Phase I", band: "$275–305k", action: "SAM.gov + Project Pitch" },
  { id: "G-DOE", name: "DOE microelectronics FOAs", band: "Varies", action: "Watch FOA calendar" },
  { id: "G-DOD-SBIR", name: "DoD SBIR trusted AI", band: "Phase I", action: "Match open topics" },
  { id: "G-STATE", name: "State semi matching", band: "$50–500k", action: "Map HQ incentives" },
  { id: "G-CHIPS", name: "CHIPS / NSTC related", band: "Large", action: "Counsel on eligibility" },
] as const;

export const INVESTOR_SEGMENTS = [
  { segment: "Deep-tech angels", check: "$25–100k", thesis: "Novel physics + seal-native compute" },
  { segment: "Semiconductor seed", check: "$250k–1M", thesis: "Fabless pattern + Soft→Hard" },
  { segment: "Crypto×AI funds", check: "$100–500k", thesis: "Sealed agents / oracles" },
  { segment: "Defense dual-use", check: "$75–250k", thesis: "SOVEREIGN seal (counsel first)" },
  { segment: "Corporate venture", check: "Strategic", thesis: "PDK / OSAT intros" },
] as const;

export const OUTREACH_SEQUENCE = [
  "Print pitch-deck.html → PDF",
  "Fill investor-crm.csv with real contacts",
  "Draft NSF SBIR Project Pitch (GRANTS.md)",
  "Dry-run: node scripts/aqai-funding-outreach.mjs",
  "Counsel: SAFE + entity + EAR",
  "Warm intros; live SMTP only with AQAI_OUTREACH_LIVE=1",
  "Submit grants via portals (human)",
] as const;

export function fundingSummaryLines(): string[] {
  return [
    `VERDICT: ${CAPITAL_VERDICT.path}`,
    `ASK: ${CAPITAL_VERDICT.ask}`,
    `REJECT: ${CAPITAL_VERDICT.reject.join(" · ")}`,
    ...CAPITAL_VERDICT.useOfFunds.map((u) => `  ${u.pct}% → ${u.item}`),
    "Gates: " + MANUFACTURING_GATES.map((g) => `${g.id}:${g.status}`).join(" · "),
  ];
}
