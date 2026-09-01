/**
 * /caduceus/speculative/chronoloan-btc500 — ChronoLoan disburse UI with wallet connect.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2 } from "lucide-react";
import { PageHead } from "@/components/PageHead";
import GalacticBackground from "@/components/GalacticBackground";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import ConnectWallet from "@/components/wallet/ConnectWallet";
import { useAetherionWallet } from "@/hooks/useAetherionWallet";
import { AETHERION } from "@/lib/brand";
import { composeGenesisLoan, GENESIS_LOAN_HONESTY } from "@/lib/genesisLoanMechanisms";
import { getInjectedProvider } from "@/lib/evmWallet";

export default function ChronoLoanBtc500Page() {
  const loan = useMemo(() => composeGenesisLoan({ updatedAt: new Date().toISOString() }), []);
  const [attestation, gas] = loan.mechanisms;
  const { account, switchToMainnet, chainId, provider } = useAetherionWallet();
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const disburseAttestation = async () => {
    if (!account || !provider) {
      setToast("Connect wallet first.");
      return;
    }
    setBusy("attestation");
    setToast(null);
    try {
      if (chainId !== 1) await switchToMainnet();
      const msg = `ChronoLoan attestation credit · seal ${loan.seal.slice(0, 18)}… · ${attestation.creditAvailable} EXCAL`;
      await provider.request({
        method: "personal_sign",
        params: [msg, account],
      });
      setToast("Attestation credit disburse signed — dry-run receipt only, not on-chain mint.");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Sign rejected");
    } finally {
      setBusy(null);
    }
  };

  const disburseGas = async () => {
    const eth = getInjectedProvider();
    if (!eth || !account) {
      setToast("Connect wallet first.");
      return;
    }
    setBusy("gas");
    setToast(null);
    try {
      if (chainId !== 1) await switchToMainnet();
      setToast(
        `Gas facility ready — ${gas.transfersFunded} transfers funded from vacuum stock. No L1 tx sent (fail-closed).`,
      );
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Preflight failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title={`ChronoLoan BTC500 — ${AETHERION}`}
        description="ChronoLoan disburse rails — attestation credit + gas facility with MetaMask SDK wallet connect."
        path="/caduceus/speculative/chronoloan-btc500"
      />
      <main className="relative z-10 mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
        <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            Aetherion
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/caduceus/speculative" className="hover:text-foreground">
            Speculative
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">ChronoLoan BTC500</span>
        </nav>

        <header className="space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-violet-200/80">ChronoLoan · speculative</p>
          <h1 className="font-serif text-4xl leading-tight text-violet-50 sm:text-5xl">ChronoLoan BTC500</h1>
          <p className="max-w-xl text-sm text-muted-foreground">{GENESIS_LOAN_HONESTY}</p>
          <ConnectWallet connectOptions={{ deepLinkPath: "/caduceus/speculative/chronoloan-btc500" }} />
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          <article className="space-y-3 rounded-md border border-cyan-400/25 bg-black/35 p-4">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200">Disburse · attestation</h2>
            <p className="text-lg text-foreground/90">{attestation.status}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {attestation.creditAvailable}/{attestation.creditCap} {attestation.creditUnit}
            </p>
            <Button type="button" size="sm" disabled={!!busy || !account} onClick={() => void disburseAttestation()}>
              {busy === "attestation" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
              Sign disburse
            </Button>
          </article>
          <article className="space-y-3 rounded-md border border-amber-400/25 bg-black/35 p-4">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-200">Disburse · gas facility</h2>
            <p className="text-lg text-foreground/90">{gas.status}</p>
            <p className="font-mono text-xs text-muted-foreground">
              transfers {gas.transfersFunded} · claims {gas.claimsFunded}
            </p>
            <Button type="button" size="sm" variant="outline" disabled={!!busy || !account} onClick={() => void disburseGas()}>
              {busy === "gas" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
              Preflight gas line
            </Button>
          </article>
        </section>

        {toast && (
          <p className="rounded-md border border-border/60 bg-muted/20 px-3 py-2 text-sm text-muted-foreground" role="status">
            {toast}
          </p>
        )}

        <p className="text-center text-[10px] text-muted-foreground">
          <Link to="/genesis-loan" className="underline underline-offset-2">
            genesis loan
          </Link>
          {" · "}
          <Link to="/founder-bootstrap" className="underline underline-offset-2">
            founder bootstrap
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
