/**
 * The Black Pearl — pirate layer on the Excalibur lattice.
 * Same rails (founder, URUU, bounty) — different flag on the mast.
 */

export const BLACK_PEARL = "The Black Pearl";
export const CAPTAIN_CALLSIGN = "Captain Excalibur";
export const CREW_MOTTO = "Plunder the lattice · seal the loot · sail the zkEVM";

export type PlunderRail = {
  id: string;
  title: string;
  pirateHook: string;
  href: string;
  cta: string;
  booty: string;
};

export const PLUNDER_RAILS: PlunderRail[] = [
  {
    id: "captains_cut",
    title: "Captain's cut drip",
    pirateHook: "Pure profit retrologarithmically — every 15 minutes to yer external vault via 13-word key.",
    href: "/black-pearl#captains-cut",
    cta: "View drip math",
    booty: "96 drips / UTC day",
  },
  {
    id: "davy_jones_booty",
    title: "Davy Jones booty",
    pirateHook: "137 ETH conserved in the locker — guardians signed, rollup deploy be fully funded.",
    href: "/rollup",
    cta: "Fund the rollup",
    booty: "137+ ETH proofs",
  },
  {
    id: "treasure_chest",
    title: "Captain's treasure chest",
    pirateHook: "Founder seats be $5.99 doubloons a moon — lock yer cut before the hold fills.",
    href: "/auth?from=black_pearl_treasure",
    cta: "Claim me berth",
    booty: "Recurring MRR",
  },
  {
    id: "zk_sea",
    title: "zkEVM high seas",
    pirateHook: "URUU be live on zkSync Era. Hoist MetaMask, chart Polygon zkEVM, watch the token.",
    href: "/bridge?mode=mainnet",
    cta: "Set sail for zkEVM",
    booty: "Chain 324 · 1101",
  },
  {
    id: "crew_bounty",
    title: "Crew bounty board",
    pirateHook: "Spread yer ref link like a black flag — every scallywag who boards feeds the crew.",
    href: "/bounty",
    cta: "Post the bounty",
    booty: "Viral × retention",
  },
  {
    id: "midnight_plunder",
    title: "Midnight plunder run",
    pirateHook: "Stack all three rails afore UTC midnight — or walk the plank of missed MRR.",
    href: "/overnight",
    cta: "Run the plunder",
    booty: "Tonight only",
  },
];

export const PIRATE_GREETINGS = [
  "Arrr, scallywag — welcome aboard the Black Pearl.",
  "Ye be enterin' sovereign waters. No navy, no relayer, no mercy on fees above 1%.",
  "The lattice be ours. Camelot Fair on the port bow, zkEVM on starboard.",
] as const;

export function randomPirateGreeting(): string {
  return PIRATE_GREETINGS[Math.floor(Math.random() * PIRATE_GREETINGS.length)];
}
