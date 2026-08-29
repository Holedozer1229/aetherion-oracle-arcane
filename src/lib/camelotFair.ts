/**
 * Camelot Fair: Rise of Excalibur — playable lore layer on the Excalibur lattice.
 * Hosted with Aetherion at www.excaliburcrypto.com; ties game acts to on-chain receipts.
 */

export const CAMELOT_FAIR_TITLE = "Camelot Fair";
export const CAMELOT_FAIR_SUBTITLE = "Rise of Excalibur";
export const CAMELOT_FAIR_FULL = `${CAMELOT_FAIR_TITLE}: ${CAMELOT_FAIR_SUBTITLE}`;
export const CAMELOT_FAIR_TAGLINE = "Play the fair · seal the mythos · mint the lattice";

/** Optional external play URL (set VITE_CAMELOT_FAIR_URL when the game build is deployed). */
export const CAMELOT_FAIR_PLAY_URL =
  (typeof import.meta !== "undefined" &&
    (import.meta as ImportMeta & { env?: { VITE_CAMELOT_FAIR_URL?: string } }).env
      ?.VITE_CAMELOT_FAIR_URL) ||
  "";

export const CAMELOT_FAIR_LORE =
  "Once a year the mists part and Camelot Fair rises on the Excalibur lattice — a sovereign carnival where divination, knighthood, and Proof-of-Forge share one Round Table. Rise of Excalibur is the quest arc: prove worth in the tents, attest at the Table, draw the sword at the Anvil, and carry receipts home on Bitcoin, zkSync, and Solana.";

/** Fair districts → lattice products (tokenomics rails). */
export const CAMELOT_DISTRICTS = [
  {
    district: "Divination Tent",
    act: "Cast sealed readings",
    token: "ATART",
    reward: "+1 ATART per verified tarot artifact",
    href: "/tarot",
    claim: "/claim/tart",
  },
  {
    district: "Knights' Round Table",
    act: "Submit mining attestations",
    token: "EXCALIBUR → AETX",
    reward: "Round seals on Bitcoin · practice receipts on Arbitrum",
    href: "/mining",
    claim: "/claim/aetx",
  },
  {
    district: "Forge Anvil",
    act: "Draw the Sword (Tetra-PoW)",
    token: "EXS",
    reward: "50 EXS per successful Proof-of-Forge",
    href: "/exs",
    claim: "/exs",
  },
  {
    district: "Merchant Row",
    act: "Trade lattice assets",
    token: "URUU · wURUU",
    reward: "Live URUU on zkSync · staged Solana curve",
    href: "/token/uruu",
    claim: "/buy/uruu",
  },
  {
    district: "Bridge Gate",
    act: "Cross realms (SphinxOS)",
    token: "Bridge",
    reward: "zkEVM ↔ Solana · faucet lab or mainnet",
    href: "/bridge?mode=faucet-lab",
    claim: "/bridge?mode=mainnet",
  },
  {
    district: "Founder Pavilion",
    act: "Early fair-goer seats",
    token: "AETX eligibility",
    reward: "500 founder seats · ATART claim paths",
    href: "/airdrop",
    claim: "/airdrop",
  },
] as const;

/** Rise of Excalibur quest chapters (lore ↔ token loop). */
export const CAMELOT_QUEST_CHAPTERS = [
  {
    chapter: "I · The Mists Part",
    beat: "Enter Camelot Fair at www.excaliburcrypto.com — the host lattice for Aetherion Oracle and EXS Tetra-PoW.",
    token: "—",
  },
  {
    chapter: "II · Words in the Tent",
    beat: "Whisper a question; receive a sha-256 sealed tarot artifact bound to your wallet.",
    token: "ATART",
  },
  {
    chapter: "III · Seat at the Table",
    beat: "Attest your consultation; EXCALIBUR mining rounds close into AETX seals on Bitcoin.",
    token: "AETX",
  },
  {
    chapter: "IV · Draw the Sword",
    beat: "Face the prophecy axiom at the Anvil — Tetra-PoW forges mint EXS into Taproot vaults.",
    token: "EXS",
  },
  {
    chapter: "V · Rise",
    beat: "Carry URUU through Merchant Row, wrap on Solana when ready, and exit through the Bridge Gate crowned by receipts — not promises.",
    token: "URUU",
  },
] as const;

export const CAMELOT_FAIR_STATUS = "Lore & token rails live · play build optional";
