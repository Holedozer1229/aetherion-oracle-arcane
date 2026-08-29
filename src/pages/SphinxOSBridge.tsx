// /bridge — SphinxOS × Aetherion zkEVM ↔ Solana bridge console
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import SphinxOSBridgePanel from "@/components/SphinxOSBridgePanel";
import { AETHERION_X_SPHINX, SPHINX_OS } from "@/lib/brand";

const SITE = "https://aetherion-oracle.com";

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "SphinxOS Bridge", item: `${SITE}/bridge` },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${SPHINX_OS} Bridge`,
    url: `${SITE}/bridge`,
    applicationCategory: "FinanceApplication",
    description:
      "Aetherion SphinxOS console: MetaMask and Rainbow deep links for zkSync Era / Polygon zkEVM mainnet, Solana Devnet faucet lab, and URUU↔wURUU bridge checklist.",
  },
];

export default function SphinxOSBridge() {
  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title={`${SPHINX_OS} Bridge — ${AETHERION_X_SPHINX} zkEVM ↔ Solana`}
        description={`${SPHINX_OS}: MetaMask/Rainbow on zkSync Era mainnet, Polygon zkEVM, Solana faucet lab, URUU↔wURUU bridge checklist.`}
        path="/bridge"
        ogType="website"
        jsonLd={jsonLd}
      />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-20">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">SphinxOS Bridge</span>
        </nav>

        <SphinxOSBridgePanel />
      </main>
      <SiteFooter />
    </div>
  );
}
