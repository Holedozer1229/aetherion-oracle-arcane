/**
 * EIP-7949 genesis attestation + CamelotScavenger EXCAL CREATE2.
 * Arachnid factory 0x4e59… · salt 0x7c2bac1d (32-byte padded).
 *
 * The pasted "0xd08b80…" is 18 bytes (OP_RETURN tail), not a 20-byte address.
 * Canonical OP_RETURN last 20 = 0xec82d08b…f909 — empty on L1 as of last probe.
 * The real CREATE2 address is keccak(0xff ++ factory ++ salt ++ keccak(initcode))[12:].
 */

import { concat, getAddress, getContractAddress, keccak256, pad, toBytes, toHex, type Hex } from "viem";
import { TREASURE_VAULT } from "./pirateTreasureFunding";

export const EIP7949_GENESIS_PATH = "/treasure/genesis-mainnet_9334.json";
export const EXCAL_STATUS_PATH = "/treasure/eip7949-excal.json";
export const EXCAL_BYTECODE_PATH = "build/contracts/contracts_CamelotScavenger_sol_CamelotScavenger.bin";

export const CREATE2_FACTORY = "0x4e59b44847b379578588920cA78FbF26c0B4956C" as const;
export const CREATE2_SALT_SHORT = "0x7c2bac1d" as const;
export const CREATE2_SALT32 = pad(CREATE2_SALT_SHORT, { size: 32 });

export const BITCOIN_GENESIS_ADDRESS = "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa";
export const COMPRESSED_PUBKEY =
  "03678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb6";
export const BIP322_SIGNATURE_B64 =
  "H9rZMVmnl3wyEyt6AJ8SQHCQ+Vn152bkJ8HYXYWkcB64EIzAbkE50lAgDa10k2VtKzAioLJOPo3WalJK2Aezs40=";
export const GENESIS_SIGNATURE_HEX =
  "0x1fdad93159a7977c32132b7a009f12407090f959f5e766e427c1d85d85a4701eb8108cc06e4139d250200dad7493656d2b3022a0b24e3e8dd66a524ad807b3b38d" as Hex;
export const TAPROOT_AVALON = "bc1pql83shz0m4znewzk82u2k5mdgeh94r3c8ks9ws00m4dm26qnjvyq0prk4n";
export const OP_RETURN_HEX = "ff7f8192ec82d08b808082feeba68090b2d4a601ff7ff909";

/** User-pasted CREATE2 label — 18 bytes, not checksummable as an address. */
export const EXCAL_PASTE_18 = "0xd08b808082feeba68090b2d4a601ff7ff909";

/** Arachnid CREATE2 of CamelotScavenger(vault) · salt 0x7c2bac1d · solc 0.8.19 */
export const EXCAL_CREATE2_PREDICTED = "0x1E4529cF826a79fd3b0E033Ff00dCDB3091c77B2" as const;

export const ARTHURIAN_MNEMONIC =
  "sword legend pull magic king arthur stone destiny forge fire steel honor quest";

/** BIP-322 genesis message — must match CamelotScavenger.GENESIS_MESSAGE byte-for-byte. */
export const GENESIS_MESSAGE =
  "Address: 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa\n" +
  "Statement: I assert control of Bitcoin address 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa.\n" +
  "Date (UTC): 2025-08-26T00:00:00Z\n" +
  "Nonce: 7c2bac1d\n" +
  "\n" +
  "Message:\n" +
  "Aiamsatoshi20250826\n" +
  "Abcdeghijklmnopqrstuvwxyz0123456789\n";

/** Posted EIP-7949 alloc label. Not the compiled CREATE2. Do not sweep. */
export const EXCAL_POSTED_ALLOC = "0xd8b934580fcE35a11B58C6D73aDee468a2833fa8" as const;

export const EXCAL_NAME = "Camelot Excalibur";
export const EXCAL_SYMBOL = "EXCAL";
export const EXCAL_STANDARD = "ERC-20";
export const EXCAL_SOLIDITY = "^0.8.19";

export const GENESIS_MINT = 7_500_000n * 10n ** 18n;
export const TOTAL_SUPPLY = 29_000_000n * 10n ** 18n;
export const PER_SOLVER_MINT = 1000n * 10n ** 18n;

export function opReturnLast20(opReturnHex = OP_RETURN_HEX): `0x${string}` {
  const hex = opReturnHex.replace(/^0x/i, "");
  if (hex.length < 40) throw new Error("OP_RETURN shorter than 20 bytes");
  return getAddress(`0x${hex.slice(-40)}`);
}

export function pasteIsTruncatedTail(paste = EXCAL_PASTE_18, opReturnHex = OP_RETURN_HEX): boolean {
  const tail = opReturnHex.replace(/^0x/i, "").slice(-36).toLowerCase();
  return paste.replace(/^0x/i, "").toLowerCase() === tail;
}

export function salt32(salt: Hex = CREATE2_SALT_SHORT): Hex {
  return pad(salt, { size: 32 });
}

export function predictExcalCreate2(initCode: Hex, factory = CREATE2_FACTORY, salt: Hex = CREATE2_SALT32): `0x${string}` {
  return getContractAddress({
    opcode: "CREATE2",
    from: getAddress(factory),
    salt,
    bytecode: initCode,
  });
}

export function factoryCalldata(initCode: Hex, salt: Hex = CREATE2_SALT32): Hex {
  return concat([salt, initCode]);
}

export function encodeExcalInitCode(creationBytecode: Hex, initialOwner: `0x${string}` = TREASURE_VAULT): Hex {
  const encodedOwner = pad(initialOwner, { size: 32 });
  return concat([creationBytecode, encodedOwner]);
}

export function expectedAddressFromPubkey(pubkeyHex = COMPRESSED_PUBKEY): `0x${string}` {
  const hex = pubkeyHex.replace(/^0x/i, "");
  return getAddress(`0x${keccak256(toBytes(`0x${hex}`)).slice(26)}`);
}

export type ExcalCreate2Status = {
  kind: "eip7949-excal";
  version: "1.0.0";
  format: "eip-7949";
  updatedAt: string;
  token: { name: string; symbol: string; standard: string; solidity: string };
  factory: typeof CREATE2_FACTORY;
  salt: typeof CREATE2_SALT_SHORT;
  salt32: Hex;
  initialOwner: string;
  predicted: `0x${string}` | null;
  opReturnLast20: `0x${string}`;
  pasted18: typeof EXCAL_PASTE_18;
  pasteIsOpReturnTail: boolean;
  factoryHasCode: boolean;
  predictedHasCode: boolean;
  predictedWei: string;
  broadcast: "FAIL_CLOSED" | "sent";
  txHash: string | null;
  blockers: string[];
  functions: string[];
  honesty: {
    bitcoinGenesisIsAttestationOnly: true;
    doesNotMint137Eth: true;
    bip322IsNotOzecdsarecover: true;
    factoryMustNotBeOwner: true;
    note: string;
  };
  note: string;
};

export function buildExcalCreate2Status(input: {
  updatedAt?: string;
  predicted?: `0x${string}` | null;
  factoryHasCode?: boolean;
  predictedHasCode?: boolean;
  predictedWei?: bigint;
  live?: boolean;
  operatorWei?: bigint;
  deployCostWei?: bigint;
  txHash?: string | null;
}): ExcalCreate2Status {
  const blockers: string[] = [];
  if (!input.predicted) blockers.push("bytecode_missing");
  if (!input.live) blockers.push("dry_run_default");
  if (!input.operatorWei || input.operatorWei < (input.deployCostWei ?? 1n)) {
    blockers.push("operator_l1_empty");
  }
  if (input.predictedHasCode) blockers.push("already_deployed");

  const predicted = input.predicted ?? null;
  return {
    kind: "eip7949-excal",
    version: "1.0.0",
    format: "eip-7949",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    token: { name: EXCAL_NAME, symbol: EXCAL_SYMBOL, standard: EXCAL_STANDARD, solidity: EXCAL_SOLIDITY },
    factory: CREATE2_FACTORY,
    salt: CREATE2_SALT_SHORT,
    salt32: CREATE2_SALT32,
    initialOwner: TREASURE_VAULT,
    predicted,
    opReturnLast20: opReturnLast20(),
    pasted18: EXCAL_PASTE_18,
    pasteIsOpReturnTail: pasteIsTruncatedTail(),
    factoryHasCode: !!input.factoryHasCode,
    predictedHasCode: !!input.predictedHasCode,
    predictedWei: (input.predictedWei ?? 0n).toString(),
    broadcast: input.txHash ? "sent" : "FAIL_CLOSED",
    txHash: input.txHash ?? null,
    blockers,
    functions: [
      "mintByMnemonic(string) — 1000 EXCAL, one mint per address",
      "withdrawRemaining() — owner only",
      "getGenesisAttestation() — pubkey, BIP-322 sig, message, hash, expected",
      "hasMinted(address) — view",
    ],
    honesty: {
      bitcoinGenesisIsAttestationOnly: true,
      doesNotMint137Eth: true,
      bip322IsNotOzecdsarecover: true,
      factoryMustNotBeOwner: true,
      note: "1A1zP1… is never swept. Constructor mints 7.5M EXCAL to the vault, not the factory. Posted 0xd08b80… is the 18-byte OP_RETURN tail, not the CREATE2 result.",
    },
    note: input.predictedHasCode
      ? "EXCAL CREATE2 has code on L1."
      : "Arrr — factory is live; EXCAL bytecode is not on L1 yet. Operator has 0 ETH so CREATE2 stays docked.",
  };
}

export function serializeExcalStatus(status: ExcalCreate2Status): string {
  return `${JSON.stringify(status, null, 2)}\n`;
}

export { toHex, keccak256 };
