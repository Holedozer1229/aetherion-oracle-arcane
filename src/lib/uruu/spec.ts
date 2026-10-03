export const URUU_CHAIN_SPEC: { label: string; value: string }[] = [
  { label: "Chain ID", value: "0x5552 (21842)" },
  { label: "Native token", value: "URU (18 decimals)" },
  { label: "Consensus", value: "Proof-of-Stake, round-robin proposer" },
  { label: "Block time", value: "2 seconds" },
  { label: "Finality", value: "2 blocks" },
  { label: "EVM version", value: "Cancun (Shanghai + blobs)" },
  { label: "Base fee", value: "EIP-1559, 50% burn floor" },
  { label: "Precompiles", value: "0x01–0x0a (standard) + 0x100 + 0x101" },
  { label: "Validators", value: "up to 128, bond 32,000 URU" },
  { label: "Reward", value: "2 URU per block, halving every 4 years" },
  { label: "Genesis supply", value: "42,000,000 URU" },
];

export const URUU_PRECOMPILE_STEP = "0x0000000000000000000000000000000000000100";
export const URUU_PRECOMPILE_SEAL = "0x0000000000000000000000000000000000000101";
export const URUU_SOURCE_REPO = "https://github.com/aetherion-oracle/uruu-1";
