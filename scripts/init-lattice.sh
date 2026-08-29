#!/usr/bin/env bash
# Initialize fair_lattice on localnet or devnet after deploy (initialize → setup_pool → seed_vault).
set -euo pipefail

CLUSTER="${CLUSTER:-localnet}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROGRAM_DIR="$ROOT/solana/fair_lattice"

. /usr/local/cargo/env 2>/dev/null || true
export PATH="/home/ubuntu/.local/share/solana/install/active_release/bin:/usr/local/cargo/bin:$PATH"

if [[ "$CLUSTER" == "devnet" ]]; then
  solana config set --url devnet
  export ANCHOR_PROVIDER_URL="https://api.devnet.solana.com"
else
  solana config set --url localhost
  export ANCHOR_PROVIDER_URL="http://127.0.0.1:8899"
fi

export ANCHOR_WALLET="${ANCHOR_WALLET:-$HOME/.config/solana/id.json}"

cd "$PROGRAM_DIR"

node <<NODE
const anchor = require("@coral-xyz/anchor");
const { PublicKey, SystemProgram, Keypair } = require("@solana/web3.js");
const { TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } = require("@solana/spl-token");
const fs = require("fs");
const path = require("path");

const cluster = process.env.CLUSTER || "localnet";
const root = process.env.ROOT || path.join(__dirname, "..");

(async () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.FairLattice;
  const wallet = provider.wallet;

  const [lattice] = PublicKey.findProgramAddressSync([Buffer.from("lattice")], program.programId);
  try {
    const state = await program.account.latticeState.fetch(lattice);
    console.log("Lattice already initialized:", lattice.toBase58());
    const outPath = path.join(root, "src/lib/solana/deployments", cluster + ".json");
    let existing = {};
    try { existing = JSON.parse(fs.readFileSync(outPath, "utf8")); } catch {}
    const out = {
      ...existing,
      cluster,
      programId: program.programId.toBase58(),
      lattice: lattice.toBase58(),
      mint: state.mint.toBase58(),
      rpc: provider.connection.rpcEndpoint,
      initializedAt: new Date().toISOString(),
    };
    fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
    console.log("Updated", outPath);
    process.exit(0);
  } catch {}

  const [solVault] = PublicKey.findProgramAddressSync([Buffer.from("vault"), lattice.toBuffer()], program.programId);
  const mintKp = Keypair.generate();
  const mint = mintKp.publicKey;
  const tokenVault = getAssociatedTokenAddressSync(mint, lattice, true);

  await program.methods.initializeLattice(new anchor.BN(100_000), new anchor.BN(10_000_000), 250, 10_000)
    .accountsPartial({ authority: wallet.publicKey, lattice, systemProgram: SystemProgram.programId })
    .rpc();

  await program.methods.setupPool()
    .accountsPartial({
      authority: wallet.publicKey, lattice, mint, tokenVault, solVault,
      tokenProgram: TOKEN_PROGRAM_ID, associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .signers([mintKp])
    .rpc();

  await program.methods.seedVault(new anchor.BN("1000000000000"))
    .accountsPartial({ authority: wallet.publicKey, lattice, mint, tokenVault, tokenProgram: TOKEN_PROGRAM_ID })
    .rpc();

  const outPath = path.join(root, "src/lib/solana/deployments", cluster + ".json");
  let existing = {};
  try { existing = JSON.parse(fs.readFileSync(outPath, "utf8")); } catch {}
  const out = {
    ...existing,
    cluster,
    programId: program.programId.toBase58(),
    lattice: lattice.toBase58(),
    mint: mint.toBase58(),
    rpc: provider.connection.rpcEndpoint,
    initializedAt: new Date().toISOString(),
  };
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log("Initialized lattice:", JSON.stringify(out, null, 2));
})();
NODE
