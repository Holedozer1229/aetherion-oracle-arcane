/**
 * Hook for MetaMask SDK + injected EVM wallet — requires WalletProvider in App tree.
 */
export { useWalletContext as useAetherionWallet } from "@/components/wallet/WalletProvider";
export type { AetherionWalletState } from "@/components/wallet/WalletProvider";
