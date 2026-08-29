import { type ReactNode, useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { clusterRpc, type ClusterName } from "@/lib/solana/fairLatticeProgram";
import "@solana/wallet-adapter-react-ui/styles.css";

type Props = {
  cluster?: ClusterName;
  children: ReactNode;
};

export default function SolanaShell({ cluster = "devnet", children }: Props) {
  const endpoint = useMemo(() => clusterRpc(cluster), [cluster]);
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    [],
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
