import { describe, expect, it } from "vitest";
import {
  buildSkyntProvenanceChain,
  extractSkyntWalletTxs,
  UNIFIED_STATE_SIG,
  verifyConservation,
  verifySkyntGenesisAnchor,
  verifyStateSigUnity,
} from "./skyntProvenance";

const manifest = {
  unity_proof: {
    skynt_signature: "3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9",
    bridge_state_sig: "3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9",
    signatures_match: true,
    j_forward_eth: 137,
    j_backward_eth: 137,
    conservation: true,
  },
};

const stark = {
  stateSig: UNIFIED_STATE_SIG,
  lock: { amountEth: 137.190325, l2Dest: "0xc5a47c9adab637d1caa791cce193079d22c8cb20" },
  guardianQuorum: { met: true },
  starkProof: { sound: true },
};

describe("skyntProvenance", () => {
  it("verifies stateSig unity", () => {
    expect(verifyStateSigUnity(manifest, stark)).toBe(true);
  });

  it("verifies 137 ETH conservation", () => {
    expect(
      verifyConservation(manifest, {
        source_chain: "ethereum",
        j_forward_eth: 137,
        j_backward_eth: 137,
        conserved: true,
      }),
    ).toBe(true);
  });

  it("extracts SKYNT wallet txs at genesis height", () => {
    const skynt = {
      address_history: {
        "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A": [
          { txid: "0x17b51a57b75e9d0ab7c8e3c8107508c80b104a1863c84d569fe23deb038afc1d", height: 1 },
          { txid: "pending_2", height: 0 },
        ],
      },
    };
    expect(extractSkyntWalletTxs(skynt)).toHaveLength(1);
    expect(verifySkyntGenesisAnchor(skynt).anchored).toBe(true);
  });

  it("builds genesis→SKYNT provenance chain", () => {
    const skynt = {
      skynt_meta: { balances: { ETH: "137.190325" } },
      address_history: {
        "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A": [
          { txid: "0x17b51a57b75e9d0ab7c8e3c8107508c80b104a1863c84d569fe23deb038afc1d", height: 1 },
        ],
      },
    };
    const chain = buildSkyntProvenanceChain({
      genesis: { attestation: { bitcoinGenesisAddress: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", create2Salt: "0x7c2bac1d" } },
      manifest,
      receipt: { source_chain: "ethereum", j_forward_eth: 137, j_backward_eth: 137, conserved: true },
      stark,
      skynt,
      l1TxResults: [{ txid: "0xabc", found: false }],
    });
    expect(chain.links.length).toBeGreaterThan(6);
    expect(chain.conservationOk).toBe(true);
    expect(chain.skyntGenesisHeightTxCount).toBe(1);
    expect(chain.verdict).toContain("PROOF-LOCKED");
  });
});
