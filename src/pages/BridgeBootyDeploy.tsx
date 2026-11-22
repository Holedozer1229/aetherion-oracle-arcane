// /bridge/booty — wallet-connected SphinxBootyBridge deploy on Ethereum L1
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import BootyBridgeDeployPanel from "@/components/bridge/BootyBridgeDeployPanel";
import ZkClaimAuctionDeployCard from "@/components/bridge/ZkClaimAuctionDeployCard";
import { AETHERION, SPHINX_OS } from "@/lib/brand";

const SITE = "https://aetherion-oracle.com";

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Bridge", item: `${SITE}/bridge` },
      {
        "@type": "ListItem",
        position: 3,
        name: "Booty Bridge Deploy",
        item: `${SITE}/bridge/booty`,
      },
    ],
  },
];

export default function BridgeBootyDeployPage() {
  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title={`ZK Claim Submission & Liquidity Portal — ${SPHINX_OS} · ${AETHERION}`}
        description="Universal ZK claim submission and underwriting gateway. Submit Groth16, STARK, or Halo2 proofs, set your beneficiary address, and deploy custom auctions or gasless solver intents."
        path="/bridge/booty"
        ogType="website"
        jsonLd={jsonLd}
      />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-20">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/bridge" className="hover:text-foreground">
            Bridge
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">ZK Claim Submission</span>
        </nav>

        <div className="space-y-8">
          <ZkClaimAuctionDeployCard />
          <BootyBridgeDeployPanel autoDeploy />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
