// /founder-bootstrap — auto-bootstrap helm + MetaMask SDK wallet
import { lazy, Suspense, useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import ConnectWallet from "@/components/wallet/ConnectWallet";
import { useAetherionWallet } from "@/hooks/useAetherionWallet";
import { AETHERION } from "@/lib/brand";

const HelmDashboard = lazy(() => import("@/components/helm/HelmDashboard"));

function HelmFallback() {
  return (
    <div className="flex min-h-[200px] items-center justify-center" role="status">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

export default function FounderBootstrapPage() {
  const { account, switchToMainnet, chainId } = useAetherionWallet();

  useEffect(() => {
    if (account && chainId !== 1) {
      void switchToMainnet().catch(() => {});
    }
  }, [account, chainId, switchToMainnet]);

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title={`Founder Bootstrap — ${AETHERION}`}
        description="Auto-bootstrap helm dashboard with MetaMask SDK wallet connect — deep link on mobile, extension on desktop."
        path="/founder-bootstrap"
      />
      <main className="relative z-10 mx-auto max-w-4xl px-5 py-12 md:py-16">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Founder bootstrap</span>
        </nav>

        <header className="mb-8 space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-violet-200/80">Auto-bootstrap</p>
          <h1 className="font-serif text-3xl text-foreground sm:text-4xl">Founder Bootstrap</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Connect MetaMask to sign bootstrap rails on Ethereum mainnet. Mobile opens the MetaMask app via deep
            link; desktop uses the extension or QR relay.
          </p>
          <ConnectWallet connectOptions={{ deepLinkPath: "/founder-bootstrap" }} />
        </header>

        <Suspense fallback={<HelmFallback />}>
          <HelmDashboard />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
