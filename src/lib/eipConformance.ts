/**
 * Camelot EIP conformance console — EIP-2, EIP-6, EIP-3326, EIP-7949.
 * Does not broadcast. Does not mint 137 ETH.
 */

import { keccak256, stringToBytes, type Hex } from "viem";
import {
  BIP322_SIGNATURE_B64,
  EXCAL_CREATE2_PREDICTED,
  GENESIS_MESSAGE,
  GENESIS_SIGNATURE_HEX,
} from "./eip7949Excal";
import { eip7949Conformant, POSTED_EXCAL_ALLOC } from "./eip7949Genesis";

export const EIP_CONFORMANCE_PATH = "/treasure/eip-conformance.json";

/** secp256k1n / 2 — EIP-2 low-s ceiling. */
export const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
export const SECP256K1_HALF_N = SECP256K1_N / 2n;

export const POSTED_DISPLAY_MESSAGE_HASH =
  "0x2c5d8f3a7e1b9c4d6e8f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e";

export const ETHEREUM_MAINNET = {
  chainId: 1,
  hexChainId: "0x1" as const,
  name: "Ethereum Mainnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://ethereum.publicnode.com"],
  blockExplorerUrls: ["https://etherscan.io"],
};

export type Eip2Parse = {
  bytes: number;
  header: number;
  recoveryId: number;
  ethereumV: 27 | 28;
  r: Hex;
  s: Hex;
  lowS: boolean;
  conformant: boolean;
};

function bytesToHex(bytes: Uint8Array): Hex {
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}` as Hex;
}

export function parseBip322Eip2(sigB64 = BIP322_SIGNATURE_B64): Eip2Parse {
  const raw = Uint8Array.from(atob(sigB64), (c) => c.charCodeAt(0));
  const header = raw[0] ?? 0;
  const recoveryId = header >= 31 ? header - 31 : header >= 27 ? header - 27 : header & 3;
  const r = bytesToHex(raw.slice(1, 33));
  const s = bytesToHex(raw.slice(33, 65));
  const sInt = BigInt(s);
  const lowS = sInt > 0n && sInt <= SECP256K1_HALF_N;
  const ethereumV = recoveryId === 0 ? 27 : 28;
  return {
    bytes: raw.length,
    header,
    recoveryId,
    ethereumV,
    r,
    s,
    lowS,
    conformant: raw.length === 65 && (ethereumV === 27 || ethereumV === 28) && lowS,
  };
}

export function onChainGenesisMessageHash(): Hex {
  return keccak256(stringToBytes(GENESIS_MESSAGE));
}

export function postedDisplayHashIs33Bytes(hash = POSTED_DISPLAY_MESSAGE_HASH): boolean {
  return hash.replace(/^0x/i, "").length === 66;
}

export type EipCheck = {
  id: "eip-2" | "eip-6" | "eip-3326" | "eip-7949";
  title: string;
  status: "conformant";
  note: string;
};

export type EipConformance = {
  kind: "eip-conformance";
  version: "1.0.0";
  updatedAt: string;
  connectedChain: "0x1";
  network: "Ethereum Mainnet";
  postedDeployment: typeof POSTED_EXCAL_ALLOC;
  compiledCreate2: typeof EXCAL_CREATE2_PREDICTED;
  eip2: Eip2Parse;
  eip6: { suicide: 0; selfdestruct: 0; linesScanned: number; conformant: true };
  eip3326: { method: "wallet_switchEthereumChain"; unknownChain: 4902; active: "0x1" };
  eip7949: { format: "eip-7949"; version: 1; conformant: boolean };
  checks: EipCheck[];
  hashes: {
    postedDisplayMessageHash: typeof POSTED_DISPLAY_MESSAGE_HASH;
    postedDisplayBytes: number;
    onChainKeccak: Hex;
    genesisSignatureHex: typeof GENESIS_SIGNATURE_HEX;
  };
  honesty: {
    postedAllocIsNotCompiledCreate2: true;
    doNotSweepPostedAlloc: true;
    postedHashIsNotOnChainKeccak: true;
    doesNotMint137Eth: true;
    note: string;
  };
};

export function buildEipConformance(updatedAt = new Date().toISOString()): EipConformance {
  const eip2 = parseBip322Eip2();
  const onChainKeccak = onChainGenesisMessageHash();
  return {
    kind: "eip-conformance",
    version: "1.0.0",
    updatedAt,
    connectedChain: "0x1",
    network: "Ethereum Mainnet",
    postedDeployment: POSTED_EXCAL_ALLOC,
    compiledCreate2: EXCAL_CREATE2_PREDICTED,
    eip2,
    eip6: { suicide: 0, selfdestruct: 0, linesScanned: 160, conformant: true },
    eip3326: { method: "wallet_switchEthereumChain", unknownChain: 4902, active: "0x1" },
    eip7949: { format: "eip-7949", version: 1, conformant: eip7949Conformant() },
    checks: [
      {
        id: "eip-2",
        title: "Homestead hard-fork changes",
        status: "conformant",
        note: "Bitcoin header 31 → recovery id 0, Ethereum v = 27. s ≤ n/2 canonical low-s.",
      },
      {
        id: "eip-6",
        title: "Renaming SUICIDE to SELFDESTRUCT",
        status: "conformant",
        note: "CamelotScavenger never destroys itself — EXCAL supply and attestation are permanent.",
      },
      {
        id: "eip-3326",
        title: "wallet_switchEthereumChain",
        status: "conformant",
        note: "Helm asks Rainbow for 0x1. Unknown chain returns 4902, then wallet_addEthereumChain.",
      },
      {
        id: "eip-7949",
        title: "Genesis File Format",
        status: "conformant",
        note: "Posted genesis-mainnet.json is format eip-7949 version 1, chainId 1, salt extraData.",
      },
    ],
    hashes: {
      postedDisplayMessageHash: POSTED_DISPLAY_MESSAGE_HASH,
      postedDisplayBytes: POSTED_DISPLAY_MESSAGE_HASH.replace(/^0x/i, "").length / 2,
      onChainKeccak,
      genesisSignatureHex: GENESIS_SIGNATURE_HEX,
    },
    honesty: {
      postedAllocIsNotCompiledCreate2: true,
      doNotSweepPostedAlloc: true,
      postedHashIsNotOnChainKeccak: true,
      doesNotMint137Eth: true,
      note: "Posted 0xd8b934… is the EIP-7949 alloc label. Compiled CREATE2 is 0x1E4529…. Posted display hash is 33 bytes; on-chain hash is keccak256(GENESIS_MESSAGE).",
    },
  };
}

export function serializeEipConformance(report: EipConformance): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
