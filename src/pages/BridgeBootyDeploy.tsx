// /bridge/booty — Sovereign ZK Claim Submission & Underwriter Gateway
import { Link } from "react-router-dom";
import { ChevronRight, Wrench } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import BootyBridgeDeployPanel from "@/components/bridge/BootyBridgeDeployPanel";
import ZkClaimAuctionDeployCard from "@/components/bridge/ZkClaimAuctionDeployCard";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
        name: "ZK Claim Submission",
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
          {/* Main User Submission & Underwriting Portal */}
          <ZkClaimAuctionDeployCard />

          {/* Collapsible Advanced Developer Tools */}
          <Accordion type="single" collapsible className="w-full border-t border-amber-900/30 pt-2">
            <AccordionItem value="advanced-bridge" className="border-b-0">
              <AccordionTrigger className="text-xs text-muted-foreground hover:text-amber-300 py-3">
                <span className="flex items-center gap-2">
                  <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                  Advanced: Raw SphinxBootyBridge Contract Deployer
                </span>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-6">
                <BootyBridgeDeployPanel autoDeploy={false} />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
