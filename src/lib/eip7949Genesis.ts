/**
 * Posted EIP-7949 genesis file — Camelot cross-chain commitment.
 * Download path matches the console "Download genesis-mainnet.json".
 *
 * Alloc names 0xd8b934… as the CREATE2 counterfactual. Compiled
 * CamelotScavenger(vault) under the same factory+salt is a different
 * address. 0xd8b934… is not swept.
 */

import { getAddress } from "viem";
import {
  BIP322_SIGNATURE_B64,
  BITCOIN_GENESIS_ADDRESS,
  COMPRESSED_PUBKEY,
  CREATE2_FACTORY,
  CREATE2_SALT_SHORT,
  OP_RETURN_HEX,
  TAPROOT_AVALON,
} from "./eip7949Excal";

export const EIP7949_GENESIS_DOWNLOAD = "/treasure/genesis-mainnet.json";
export const EIP7949_GENESIS_CANONICAL = "/treasure/genesis-mainnet_9334.json";

export const POSTED_EXCAL_ALLOC = "0xd8b934580fcE35a11B58C6D73aDee468a2833fa8" as const;

export type Eip7949AllocEntry = { balance: string; comment?: string };

export type Eip7949Genesis = {
  format: "eip-7949";
  version: 1;
  config: Record<string, number>;
  nonce: string;
  timestamp: string;
  extraData: string;
  gasLimit: string;
  difficulty: string;
  mixHash: string;
  coinbase: string;
  baseFeePerGas: string;
  alloc: Record<string, Eip7949AllocEntry>;
  attestation: {
    bitcoinGenesisAddress: string;
    compressedPubkey: string;
    bip322Signature: string;
    opReturn: string;
    taproot: string;
    create2Salt: string;
    create2Factory: string;
  };
};

export const POSTED_EIP7949_GENESIS: Eip7949Genesis = {
  format: "eip-7949",
  version: 1,
  config: {
    chainId: 1,
    homesteadBlock: 0,
    eip150Block: 0,
    eip155Block: 0,
    eip158Block: 0,
    byzantiumBlock: 0,
    constantinopleBlock: 0,
    petersburgBlock: 0,
    istanbulBlock: 0,
    berlinBlock: 0,
    londonBlock: 0,
    shanghaiTime: 0,
    cancunTime: 0,
  },
  nonce: "0x0000000000000000",
  timestamp: "0x0",
  extraData: CREATE2_SALT_SHORT,
  gasLimit: "0x1c9c380",
  difficulty: "0x0",
  mixHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
  coinbase: "0x0000000000000000000000000000000000000000",
  baseFeePerGas: "0x3b9aca00",
  alloc: {
    "0x4e59b44847b379578588920ca78fbf26c0b4956c": {
      balance: "0x0",
      comment: "Canonical deterministic-deployment proxy (Arachnid factory)",
    },
    "0xd8b934580fce35a11b58c6d73adee468a2833fa8": {
      balance: "0x0",
      comment: "CamelotScavenger (EXCAL) — CREATE2 counterfactual",
    },
  },
  attestation: {
    bitcoinGenesisAddress: BITCOIN_GENESIS_ADDRESS,
    compressedPubkey: COMPRESSED_PUBKEY,
    bip322Signature: BIP322_SIGNATURE_B64,
    opReturn: OP_RETURN_HEX,
    taproot: TAPROOT_AVALON,
    create2Salt: CREATE2_SALT_SHORT,
    create2Factory: CREATE2_FACTORY,
  },
};

export type GenesisCheck = { ok: boolean; detail: string };

export function validateEip7949Genesis(g: Eip7949Genesis = POSTED_EIP7949_GENESIS): GenesisCheck[] {
  const factoryKey = Object.keys(g.alloc).find(
    (k) => getAddress(k) === getAddress(CREATE2_FACTORY),
  );
  const postedKey = Object.keys(g.alloc).find(
    (k) => getAddress(k) === getAddress(POSTED_EXCAL_ALLOC),
  );
  return [
    { ok: g.format === "eip-7949", detail: "format eip-7949" },
    { ok: g.version === 1, detail: "version 1" },
    { ok: g.config.chainId === 1, detail: "chainId 1" },
    { ok: g.extraData === CREATE2_SALT_SHORT, detail: "extraData salt 0x7c2bac1d" },
    { ok: !!factoryKey, detail: "alloc includes Arachnid factory" },
    { ok: !!postedKey, detail: "alloc includes posted 0xd8b934… counterfactual" },
    {
      ok: g.attestation.bitcoinGenesisAddress === BITCOIN_GENESIS_ADDRESS,
      detail: "Bitcoin genesis attestation-only",
    },
    {
      ok: g.attestation.bip322Signature === BIP322_SIGNATURE_B64,
      detail: "BIP-322 signature matches posted bytes",
    },
    {
      ok: getAddress(g.attestation.create2Factory) === getAddress(CREATE2_FACTORY),
      detail: "attestation factory is Arachnid 0x4e59…",
    },
  ];
}

export function eip7949Conformant(g: Eip7949Genesis = POSTED_EIP7949_GENESIS): boolean {
  return validateEip7949Genesis(g).every((c) => c.ok);
}
