import { Link } from "react-router-dom";
import { ChevronRight, Copy, Wallet, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FOUNDER_BOOTSTRAP_PATH,
  FOUNDER_BOOTSTRAP_ROUTE,
  type FounderBootstrapCard,
} from "@/lib/founderBootstrap";
import { siteUrl } from "@/lib/site";

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [value]);

  return (
    <div className="rounded-lg border border-amber-400/20 bg-black/30 p-4">
      <p className="text-[10px] uppercase tracking-[0.2em] text-amber-300/70">{label}</p>
      <div className="mt-2 flex items-start gap-2">
        <code className="flex-1 break-all font-mono text-sm text-amber-100">{value}</code>
        <Button type="button" size="sm" variant="outline" onClick={copy} className="shrink-0">
          <Copy className="h-3.5 w-3.5" />
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}

export default function FounderBootstrap() {
  const [card, setCard] = useState<FounderBootstrapCard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch(`${FOUNDER_BOOTSTRAP_PATH}?t=${Date.now()}`);
        if (!res.ok) throw new Error(`${res.status}`);
        setCard((await res.json()) as FounderBootstrapCard);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, []);

  const operator = card?.deposits.find((d) => d.role === "operator");

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title="Founder Bootstrap — fund Chronoloan mainnet"
        description="Personalized seed instructions for Travis D Jones: send ETH to the operator address, then run live Chronoloan deploy."
        path={FOUNDER_BOOTSTRAP_ROUTE}
        ogType="website"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Founder Bootstrap Card",
            url: siteUrl(FOUNDER_BOOTSTRAP_ROUTE),
          },
        ]}
      />

      <main className="relative z-10 mx-auto max-w-2xl px-5 py-12 md:py-20" data-testid="founder-bootstrap-page">
        <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/windfall" className="hover:text-foreground">
            Windfall
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Founder Bootstrap</span>
        </nav>

        <header className="mb-8 space-y-3">
          <Badge variant="outline" className="border-amber-400/40 text-amber-200">
            {card?.verdict ?? "LOADING"}
          </Badge>
          <h1 className="font-display text-3xl md:text-4xl tracking-tight text-amber-50">
            Bootstrap me — Chronoloan mainnet
          </h1>
          <p className="text-muted-foreground font-serif leading-relaxed">
            {card?.personalizedFor ?? "Travis D Jones · AETHERION QAI founder"} — send L1 ETH to the operator
            wallet below. After seed gas lands, one command runs the full CAL pipeline on your behalf.
          </p>
        </header>

        {error && (
          <p className="mb-4 text-sm text-red-400">
            Artifact missing — run <code className="text-xs">npm run founder:bootstrap</code> ({error})
          </p>
        )}

        {card && (
          <div className="space-y-6">
            <section
              className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-6"
              data-testid="founder-deposit-operator"
            >
              <div className="flex items-center gap-2 text-amber-300">
                <Wallet className="h-5 w-5" />
                <h2 className="font-serif text-xl">{operator?.label ?? "Send ETH to operator"}</h2>
              </div>
              <p className="mt-2 text-sm text-amber-100/80">{card.honestSummary}</p>

              <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                {operator?.qrDataUri && (
                  <img
                    src={operator.qrDataUri}
                    alt="QR code — send ETH to operator"
                    width={220}
                    height={220}
                    className="rounded-lg border border-amber-400/20 bg-white p-2"
                    data-testid="founder-qr"
                  />
                )}
                <div className="flex-1 space-y-3 w-full">
                  <CopyField label="Operator address (fund this)" value={operator?.address ?? ""} />
                  <div className="grid gap-2 sm:grid-cols-2 text-sm">
                    <div className="rounded border border-amber-400/15 bg-black/20 p-3">
                      <p className="text-[10px] uppercase text-amber-300/60">Minimum</p>
                      <p className="font-mono">{operator?.minEth.toFixed(6)} ETH</p>
                    </div>
                    <div className="rounded border border-amber-400/15 bg-black/20 p-3">
                      <p className="text-[10px] uppercase text-amber-300/60">Recommended</p>
                      <p className="font-mono text-amber-200">{operator?.recommendedEth} ETH</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{operator?.purpose}</p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-violet-400/25 bg-violet-950/20 p-5">
              <div className="flex items-center gap-2 text-violet-300">
                <Zap className="h-4 w-4" />
                <h2 className="font-serif text-lg">After you seed gas</h2>
              </div>
              <pre
                className="mt-3 overflow-x-auto rounded bg-black/40 p-4 font-mono text-xs text-violet-200/90"
                data-testid="founder-after-seed-command"
              >
                {card.afterSeedCommand}
              </pre>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Attestation root{" "}
                <code className="text-violet-300">{card.attestation.attestationRoot.slice(0, 18)}…</code> ·{" "}
                {card.attestation.chronoloanBinding}
              </p>
            </section>

            <section className="rounded-lg border border-border/40 p-4 text-sm">
              <h2 className="font-serif text-lg">Attestation</h2>
              <ul className="mt-2 space-y-1 text-muted-foreground text-xs">
                <li>
                  Founder: <span className="text-foreground">{card.attestation.founder}</span>
                </li>
                <li>
                  Email:{" "}
                  <a href={`mailto:${card.attestation.founderEmail}`} className="text-cyan-400 underline">
                    {card.attestation.founderEmail}
                  </a>
                </li>
                <li>
                  Operator: <code className="text-xs">{card.attestation.operatorAddress}</code>
                </li>
                <li>
                  Vault: <code className="text-xs">{card.attestation.vaultAddress}</code>
                </li>
                <li>
                  Balance now: {card.operatorBalance.l1Eth.toFixed(6)} ETH (
                  {card.operatorBalance.l1Eth === 0 ? "fund me" : "partial or ready"})
                </li>
                <li>
                  TREASURE_BRIDGE_PRIVATE_KEY: {card.envAudit.treasureBridgePrivateKey}
                </li>
              </ul>
              <p className="mt-3 text-[10px]">{card.honesty.note}</p>
            </section>

            <div className="flex flex-wrap gap-3">
              <Button variant="outline" asChild>
                <Link to="/windfall">Windfall</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/bridge">Bridge</Link>
              </Button>
              <Button variant="outline" asChild>
                <a href={FOUNDER_BOOTSTRAP_PATH} target="_blank" rel="noreferrer">
                  JSON artifact
                </a>
              </Button>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
