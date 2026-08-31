// /bridge/aetherion — Aetherion-native L1 bridge deploy + claim path
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import DevnetRollupStrip from "@/components/DevnetRollupStrip";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import AetherionBridgeDeployPanel from "@/components/bridge/AetherionBridgeDeployPanel";
import GlobalStandardsPanel from "@/components/standards/GlobalStandardsPanel";
import { AETHERION_X_SPHINX, SPHINX_OS } from "@/lib/brand";
import { CANONICAL_BOOTY_ETH } from "@/lib/pirateTreasureFunding";

const SITE = "https://www.excaliburcrypto.com";

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Bridge", item: `${SITE}/bridge` },
      { "@type": "ListItem", position: 3, name: "Aetherion Bridge", item: `${SITE}/bridge/aetherion` },
    ],
  },
];

export default function AetherionBridgePage() {
  return (
    <div className="relative min-h-screen text-foreground">
      <DevnetRollupStrip />
      <GalacticBackground />
      <PageHead
        title={`Aetherion Bridge — L1 lock · STARK claim · ${AETHERION_X_SPHINX}`}
        description={`Deploy AetherionBridge on Ethereum mainnet. Tetra attestation, vault routing, zk claim path. ${CANONICAL_BOOTY_ETH} ETH is proof-ledger only.`}
        path="/bridge/aetherion"
        ogType="website"
        jsonLd={jsonLd}
      />

      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-20">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/bridge" className="hover:text-foreground">
            {SPHINX_OS} Bridge
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Aetherion Bridge</span>
        </nav>

        <header className="mb-8 space-y-2">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Aetherion Bridge</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Our own bridge architecture: L1 ETH lock, STARK-proof gated release, Tetra-PoW / Caduceus attestation
            binding, and optional zkSync Era L2 hooks. Compatible with the SKYNT claim evidence pipeline but
            distinct from SphinxBootyBridge.
          </p>
        </header>

        <AetherionBridgeDeployPanel />

        <GlobalStandardsPanel surface="bridge" className="mt-6" />

        <section className="mt-8 rounded-lg border border-border/50 bg-card/50 p-5 text-sm space-y-3">
          <h2 className="font-semibold">Architecture (designed vs deployed)</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li>
              <strong className="text-foreground">Designed:</strong> lock/mint via depositLock, claimStarkProof with
              tetraAttestation, CREATE2 address prediction, L2MessageHook for Era relay.
            </li>
            <li>
              <strong className="text-foreground">Deployed:</strong> only after your wallet signs deploy on mainnet —
              check{" "}
              <a href="/treasure/aetherion-bridge-deploy.json" className="text-primary hover:underline">
                aetherion-bridge-deploy.json
              </a>
              .
            </li>
            <li>
              <strong className="text-foreground">Funding:</strong> {CANONICAL_BOOTY_ETH} ETH SKYNT proof-ledger does
              NOT auto-fund the bridge. Real L1 ETH deposits required.
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
