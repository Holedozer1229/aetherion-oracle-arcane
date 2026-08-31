/**
 * Global standards registry — advantageous EIPs, BIPs, and legal EIN attestation hooks
 * wired across bridge deploy, claim pipeline, chipset, and speculative preflight.
 *
 * Honesty: catalog describes intended conformance; on-chain verification is separate.
 */

import { keccak256, stringToBytes, type Hex } from "viem";
import { CREATE2_FACTORY } from "./bootyInject";
import { BITCOIN_GENESIS_ADDRESS, GENESIS_MESSAGE } from "./eip7949Excal";

export const ETHEREUM_MAINNET_CHAIN_ID = 1;

export const GLOBAL_STANDARDS_ARTIFACT_PATH = "/treasure/global-standards-audit.json";

export type StandardKind = "EIP" | "BIP" | "EIN";

export type StandardHook =
  | "chainId"
  | "typedData"
  | "personalSign"
  | "contractSignature"
  | "proxyStorage"
  | "excalGenesis"
  | "create2"
  | "blobRef"
  | "eoaDelegation"
  | "hdWallet"
  | "schnorr"
  | "proofOfFunds"
  | "segwit"
  | "legalEntity";

export type StandardEntry = {
  id: string;
  kind: StandardKind;
  title: string;
  hook: StandardHook;
  active: boolean;
  surfaces: ("bridge" | "deploy" | "claim" | "chipset" | "speculative" | "genesis-loan")[];
  module: string;
  note: string;
};

/** Proposed legal entity — EIN pending per G1 entity-formation-runbook. */
export const LEGAL_ENTITY = {
  name: "Aetherion QAI, Inc.",
  jurisdiction: "Delaware C-corp",
  founder: "Travis D Jones",
  founderAddress: "1515 Trainer-Wuest Rd, Blanco, TX 78606",
  ein: null as string | null,
  einStatus: "pending" as "pending" | "assigned",
  uei: null as string | null,
  attestationNote:
    "EIN is optional legal metadata on bridge deploy artifacts until IRS CP 575 is filed (G1 gate g1-ein-bank).",
};

export const GLOBAL_STANDARDS: StandardEntry[] = [
  {
    id: "EIP-155",
    kind: "EIP",
    title: "Simple replay attack protection",
    hook: "chainId",
    active: true,
    surfaces: ["bridge", "deploy", "claim"],
    module: "aetherionBridge.ts",
    note: `chainId=${ETHEREUM_MAINNET_CHAIN_ID} enforced in deploy preflight and claim calldata.`,
  },
  {
    id: "EIP-712",
    kind: "EIP",
    title: "Typed structured data hashing and signing",
    hook: "typedData",
    active: true,
    surfaces: ["claim", "bridge"],
    module: "globalStandardsRegistry.ts",
    note: "Bridge metadata and claim preflight use typed-data domain aetherion-bridge-v1.",
  },
  {
    id: "EIP-191",
    kind: "EIP",
    title: "Signed data standard",
    hook: "personalSign",
    active: true,
    surfaces: ["deploy", "genesis-loan"],
    module: "bip322GenesisAttest.ts",
    note: "Personal-sign prefix available for operator attestation bundles.",
  },
  {
    id: "EIP-1271",
    kind: "EIP",
    title: "Standard signature validation method for contracts",
    hook: "contractSignature",
    active: false,
    surfaces: ["claim"],
    module: "globalStandardsRegistry.ts",
    note: "Reserved for smart-wallet claim submitters; not required for EOA deploy path.",
  },
  {
    id: "EIP-1967",
    kind: "EIP",
    title: "Proxy storage slots",
    hook: "proxyStorage",
    active: false,
    surfaces: ["deploy"],
    module: "globalStandardsRegistry.ts",
    note: "AetherionBridge is non-upgradeable; slot constants documented for future proxy.",
  },
  {
    id: "EIP-7949",
    kind: "EIP",
    title: "EXCAL genesis attestation format",
    hook: "excalGenesis",
    active: true,
    surfaces: ["bridge", "deploy", "claim", "chipset"],
    module: "eip7949Excal.ts",
    note: "Tetra attestation root binds Caduceus EXCAL genesis path into bridge constructor.",
  },
  {
    id: "EIP-1014",
    kind: "EIP",
    title: "CREATE2 deterministic deployments",
    hook: "create2",
    active: true,
    surfaces: ["bridge", "deploy"],
    module: "aetherionBridge.ts",
    note: `Arachnid factory ${CREATE2_FACTORY} · AETHERION_CREATE2_SALT.`,
  },
  {
    id: "EIP-4844",
    kind: "EIP",
    title: "Shard blob transactions",
    hook: "blobRef",
    active: false,
    surfaces: ["speculative"],
    module: "globalStandardsRegistry.ts",
    note: "Blob versioned-hash slot reserved for future STARK proof blob anchoring.",
  },
  {
    id: "EIP-7702",
    kind: "EIP",
    title: "Set EOA account code",
    hook: "eoaDelegation",
    active: false,
    surfaces: ["deploy"],
    module: "globalStandardsRegistry.ts",
    note: "Optional future path for delegated deploy signers; not used in v1 bridge.",
  },
  {
    id: "EIP-2",
    kind: "EIP",
    title: "Homestead hard-fork changes (low-s)",
    hook: "personalSign",
    active: true,
    surfaces: ["genesis-loan", "chipset"],
    module: "eipConformance.ts",
    note: "BIP-322 genesis sig parsed for low-s conformance.",
  },
  {
    id: "BIP-32",
    kind: "BIP",
    title: "Hierarchical deterministic wallets",
    hook: "hdWallet",
    active: true,
    surfaces: ["deploy", "chipset"],
    module: "@scure/bip32",
    note: "HD derivation available for multi-chain operator keys (m/44'/60'/0'/0/n EVM).",
  },
  {
    id: "BIP-39",
    kind: "BIP",
    title: "Mnemonic code for generating deterministic keys",
    hook: "hdWallet",
    active: true,
    surfaces: ["chipset", "genesis-loan"],
    module: "@scure/bip39",
    note: "Mnemonic entropy for Caduceus dual-key ritual (not mainnet sweep).",
  },
  {
    id: "BIP-44",
    kind: "BIP",
    title: "Multi-account hierarchy",
    hook: "hdWallet",
    active: true,
    surfaces: ["deploy"],
    module: "globalStandardsRegistry.ts",
    note: "Default EVM path m/44'/60'/0'/0/0 for treasure-bridge operator derivation.",
  },
  {
    id: "BIP-340",
    kind: "BIP",
    title: "Schnorr signatures for secp256k1",
    hook: "schnorr",
    active: true,
    surfaces: ["chipset", "speculative"],
    module: "caduceusChain.ts",
    note: "Taproot/Schnorr vocabulary in Caduceus chain rail and Tetra dual-secp256k1 PoW.",
  },
  {
    id: "BIP-322",
    kind: "BIP",
    title: "Generic signed message format",
    hook: "proofOfFunds",
    active: true,
    surfaces: ["genesis-loan", "bridge", "claim"],
    module: "bip322GenesisAttest.ts",
    note: `Genesis attestation for ${BITCOIN_GENESIS_ADDRESS} — proof-of-funds ritual, not spend.`,
  },
  {
    id: "BIP-141",
    kind: "BIP",
    title: "Segregated Witness",
    hook: "segwit",
    active: true,
    surfaces: ["chipset"],
    module: "bip173Bech32Costume.ts",
    note: "Bech32/taproot address refs in SKYNT witness costume layer.",
  },
  {
    id: "EIN-legal",
    kind: "EIN",
    title: "Employer Identification Number (IRS)",
    hook: "legalEntity",
    active: false,
    surfaces: ["bridge", "deploy", "chipset"],
    module: "globalStandardsRegistry.ts",
    note: LEGAL_ENTITY.attestationNote,
  },
];

export type GlobalStandardsMetadata = {
  kind: "global-standards-metadata";
  version: "1.0.0";
  updatedAt: string;
  activeCount: number;
  totalCount: number;
  eips: string[];
  bips: string[];
  ein: typeof LEGAL_ENTITY;
  standardsDigest: Hex;
  typedDataDomain: {
    name: "AetherionBridge";
    version: "1";
    chainId: number;
    verifyingContract: string | null;
  };
  hooks: Record<StandardHook, string[]>;
};

export type GlobalStandardsAudit = GlobalStandardsMetadata & {
  auditKind: "global-standards-audit";
  surfaces: Record<string, StandardEntry[]>;
  blockers: string[];
  verdict: "PASS" | "PARTIAL" | "FAIL_CLOSED";
};

export const EVM_HD_PATH = "m/44'/60'/0'/0/0";
export const BTC_HD_PATH = "m/44'/0'/0'/0/0";

export const EIP712_BRIDGE_DOMAIN = {
  name: "AetherionBridge" as const,
  version: "1" as const,
  chainId: ETHEREUM_MAINNET_CHAIN_ID,
};

export function standardsForSurface(
  surface: StandardEntry["surfaces"][number],
): StandardEntry[] {
  return GLOBAL_STANDARDS.filter((s) => s.surfaces.includes(surface));
}

export function activeStandards(): StandardEntry[] {
  return GLOBAL_STANDARDS.filter((s) => s.active);
}

export function computeStandardsDigest(extra?: string): Hex {
  const payload = GLOBAL_STANDARDS.map((s) => `${s.id}|${s.active}|${s.hook}`).join("\n");
  const tail = extra ? `\n${extra}` : "";
  return keccak256(stringToBytes(`${payload}${tail}`));
}

export function buildStandardsHooksMap(): Record<StandardHook, string[]> {
  const hooks = {} as Record<StandardHook, string[]>;
  for (const s of GLOBAL_STANDARDS) {
    if (!hooks[s.hook]) hooks[s.hook] = [];
    hooks[s.hook].push(s.id);
  }
  return hooks;
}

export function buildLegalEntityAttestation(ein?: string | null): typeof LEGAL_ENTITY & { attestedAt: string } {
  return {
    ...LEGAL_ENTITY,
    ein: ein ?? LEGAL_ENTITY.ein,
    einStatus: ein ? "assigned" : LEGAL_ENTITY.einStatus,
    attestedAt: new Date().toISOString(),
  };
}

/** Metadata blob embedded in bridge deploy artifacts and claim pipeline JSON. */
export function buildGlobalStandardsMetadata(input?: {
  verifyingContract?: string | null;
  updatedAt?: string;
}): GlobalStandardsMetadata {
  const active = activeStandards();
  return {
    kind: "global-standards-metadata",
    version: "1.0.0",
    updatedAt: input?.updatedAt ?? new Date().toISOString(),
    activeCount: active.length,
    totalCount: GLOBAL_STANDARDS.length,
    eips: GLOBAL_STANDARDS.filter((s) => s.kind === "EIP").map((s) => s.id),
    bips: GLOBAL_STANDARDS.filter((s) => s.kind === "BIP").map((s) => s.id),
    ein: buildLegalEntityAttestation(process.env?.AETHERION_EIN ?? null),
    standardsDigest: computeStandardsDigest(GENESIS_MESSAGE.slice(0, 32)),
    typedDataDomain: {
      ...EIP712_BRIDGE_DOMAIN,
      verifyingContract: input?.verifyingContract ?? null,
    },
    hooks: buildStandardsHooksMap(),
  };
}

export function buildGlobalStandardsAudit(input?: {
  bridgeDeployed?: boolean;
  operatorKeyPresent?: boolean;
  operatorFunded?: boolean;
}): GlobalStandardsAudit {
  const blockers: string[] = [];
  if (input?.bridgeDeployed === false) {
    blockers.push("AetherionBridge not deployed on mainnet — EIP-1014 CREATE2 address unused.");
  }
  if (input?.operatorKeyPresent === false) {
    blockers.push("TREASURE_BRIDGE_PRIVATE_KEY absent — deploy fail-closed.");
  }
  if (input?.operatorFunded === false) {
    blockers.push("Operator unfunded — real L1 ETH required (137 ETH proof-ledger does not fund deploy).");
  }
  if (!LEGAL_ENTITY.ein && !process.env?.AETHERION_EIN) {
    blockers.push("EIN optional — legal entity attestation pending (G1 g1-ein-bank).");
  }

  const surfaces: Record<string, StandardEntry[]> = {};
  for (const surface of ["bridge", "deploy", "claim", "chipset", "speculative", "genesis-loan"] as const) {
    surfaces[surface] = standardsForSurface(surface);
  }

  const criticalActive = ["EIP-155", "EIP-7949", "EIP-1014", "BIP-322"];
  const missingCritical = criticalActive.filter(
    (id) => !GLOBAL_STANDARDS.find((s) => s.id === id && s.active),
  );

  let verdict: GlobalStandardsAudit["verdict"] = "PASS";
  if (missingCritical.length > 0 || input?.operatorKeyPresent === false) {
    verdict = "PARTIAL";
  }
  if (input?.operatorKeyPresent === false && input?.operatorFunded === false) {
    verdict = "FAIL_CLOSED";
  }

  return {
    auditKind: "global-standards-audit",
    ...buildGlobalStandardsMetadata(),
    surfaces,
    blockers,
    verdict,
  };
}

/** Speculative-real preflight: standards gate before advisory fire window. */
export function speculativeStandardsPreflight(): {
  ok: boolean;
  activeStandards: string[];
  blockers: string[];
  note: string;
} {
  const spec = standardsForSurface("speculative");
  const active = spec.filter((s) => s.active).map((s) => s.id);
  const blockers: string[] = [];
  if (!active.includes("BIP-340")) {
    blockers.push("BIP-340 Schnorr hook inactive — speculative Tetra window degraded.");
  }
  return {
    ok: blockers.length === 0,
    activeStandards: active,
    blockers,
    note: "Speculative Schumann fire window runs after standards preflight — timing ritual only.",
  };
}
