/**
 * L1 Sail Genesis tab — EIP-7949 Bitcoin-attested config bundle.
 */

import {
  BITCOIN_GENESIS_ADDRESS,
  BIP322_SIGNATURE_B64,
  COMPRESSED_PUBKEY,
  CREATE2_FACTORY,
  CREATE2_SALT32,
  CREATE2_SALT_SHORT,
  EXCAL_CREATE2_PREDICTED,
  EXCAL_PASTE_18,
  EXCAL_POSTED_ALLOC,
  GENESIS_MESSAGE,
  OP_RETURN_HEX,
  TAPROOT_AVALON,
  opReturnLast20,
} from "../eip7949Excal";
import { UNIFIED_STATE_SIG, CREATE2_SALT } from "../skyntProvenance";
import { buildPosAttestationHash } from "../qai/posEvidence";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { URUU_ADDRESS, URUU_CHAIN, URUU_CHAIN_ID, URUU_TICK } from "../uruu";

export const L1_SAIL_STATUS_PATH = "/treasure/l1-sail-status.json";
export const POS_EVIDENCE_PATH = "/treasure/pos-evidence.json";

export type L1SailGenesisConfig = {
  format: "eip-7949-l1-sail";
  create2: {
    factory: typeof CREATE2_FACTORY;
    saltShort: typeof CREATE2_SALT_SHORT;
    salt32: typeof CREATE2_SALT32;
    predictedExcal: typeof EXCAL_CREATE2_PREDICTED;
    postedAlloc: typeof EXCAL_POSTED_ALLOC;
    pasted18: typeof EXCAL_PASTE_18;
    opReturnLast20: ReturnType<typeof opReturnLast20>;
  };
  bitcoinAttestation: {
    genesisAddress: typeof BITCOIN_GENESIS_ADDRESS;
    compressedPubkey: typeof COMPRESSED_PUBKEY;
    bip322SignatureB64: typeof BIP322_SIGNATURE_B64;
    taproot: typeof TAPROOT_AVALON;
    opReturn: typeof OP_RETURN_HEX;
    messagePreview: string;
  };
  tetraBind: {
    stateSig: typeof UNIFIED_STATE_SIG;
    create2Salt: typeof CREATE2_SALT;
    posAttestationHash: ReturnType<typeof buildPosAttestationHash>;
    canonicalBootyEth: number;
    note: string;
  };
  uruuQuantum: {
    tick: typeof URUU_TICK;
    chain: typeof URUU_CHAIN;
    chainId: typeof URUU_CHAIN_ID;
    address: typeof URUU_ADDRESS;
    positioning: string;
  };
  honesty: {
    bitcoinGenesisNeverSwept: true;
    postedAllocNotLiveCode: true;
    doesNotMint137Eth: true;
    simulatorOnly: true;
  };
};

export function buildL1SailGenesisConfig(tipHash = "0x" + "ab".repeat(32)): L1SailGenesisConfig {
  const posAttestationHash = buildPosAttestationHash({
    tipHash,
    predictedL1: EXCAL_CREATE2_PREDICTED,
    stateSig: UNIFIED_STATE_SIG,
    create2Salt: CREATE2_SALT,
    canonicalEth: CANONICAL_BOOTY_ETH,
  });

  return {
    format: "eip-7949-l1-sail",
    create2: {
      factory: CREATE2_FACTORY,
      saltShort: CREATE2_SALT_SHORT,
      salt32: CREATE2_SALT32,
      predictedExcal: EXCAL_CREATE2_PREDICTED,
      postedAlloc: EXCAL_POSTED_ALLOC,
      pasted18: EXCAL_PASTE_18,
      opReturnLast20: opReturnLast20(),
    },
    bitcoinAttestation: {
      genesisAddress: BITCOIN_GENESIS_ADDRESS,
      compressedPubkey: COMPRESSED_PUBKEY,
      bip322SignatureB64: BIP322_SIGNATURE_B64,
      taproot: TAPROOT_AVALON,
      opReturn: OP_RETURN_HEX,
      messagePreview: GENESIS_MESSAGE.split("\n")[0],
    },
    tetraBind: {
      stateSig: UNIFIED_STATE_SIG,
      create2Salt: CREATE2_SALT,
      posAttestationHash,
      canonicalBootyEth: CANONICAL_BOOTY_ETH,
      note: "Tetra-PoW tip → CREATE2 EXCAL → unified stateSig. Proof ledger only — not spendable L1 ETH.",
    },
    uruuQuantum: {
      tick: URUU_TICK,
      chain: URUU_CHAIN,
      chainId: URUU_CHAIN_ID,
      address: URUU_ADDRESS,
      positioning: "Immutable URUU on zkSync Era — wrapper-only flow, no free spray. See /airdrop and /token/lattice.",
    },
    honesty: {
      bitcoinGenesisNeverSwept: true,
      postedAllocNotLiveCode: true,
      doesNotMint137Eth: true,
      simulatorOnly: true,
    },
  };
}
