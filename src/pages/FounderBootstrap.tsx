/**
 * /founder-bootstrap — active vault funding note + helm bootstrap entry.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHead } from "@/components/PageHead";
import { GalacticBackground } from "@/components/GalacticBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGACY_TREASURE_VAULT } from "@/lib/pirateTreasureFunding";
import { VAULT_REGISTRY_PATH, type VaultRegistry } from "@/lib/vaultRegistry";

function shortAddr(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

export default function FounderBootstrap() {
  const [registry, setRegistry] = useState<VaultRegistry | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(VAULT_REGISTRY_PATH)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: VaultRegistry | null) => setRegistry(data))
      .catch(() => setErr("Could not load vault registry — run npm run vault:create"));
  }, []);

  const active = registry?.active.address;
  const legacy = registry?.legacy.address ?? LEGACY_TREASURE_VAULT;

  return (
    <div className="relative min-h-screen text-foreground">
      <GalacticBackground />
      <PageHead
        title="Founder Bootstrap — fund active vault"
        description="New treasure vault for on-chain collection. Fund the active vault with L1 ETH for gas."
        path="/founder-bootstrap"
      />
      <main className="relative z-10 mx-auto max-w-3xl px-5 py-12 md:py-16 space-y-8">
        <header className="space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-violet-200/80">Vault bootstrap</p>
          <h1 className="font-serif text-3xl text-foreground sm:text-4xl">Founder Bootstrap</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            A fresh active vault holds the new <code className="text-xs">TREASURE_BRIDGE_PRIVATE_KEY</code> (local{" "}
            <code className="text-xs">.env</code> only). Legacy dust on the old vault stays locked without the original
            key.
          </p>
        </header>

        <section className="rounded-md border border-emerald-500/30 bg-black/35 p-5 space-y-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-200">Fund this vault</h2>
          {active ? (
            <>
              <p className="font-mono text-lg text-emerald-100 break-all">{active}</p>
              <p className="text-xs text-muted-foreground">
                Send L1 ETH to this address for gas. Collection rails (<code>npm run mine:collect:live</code>, vacuum)
                use this vault as operator/recipient.
              </p>
              {registry?.active.keyHint ? (
                <p className="font-mono text-[11px] text-muted-foreground">Key hint: {registry.active.keyHint}</p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-amber-200">
              No active vault in registry. Run <code className="text-xs">npm run vault:create</code> locally.
            </p>
          )}
          {err ? <p className="text-xs text-amber-300">{err}</p> : null}
        </section>

        <section className="rounded-md border border-amber-500/25 bg-black/30 p-4 space-y-2 text-sm text-muted-foreground">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-200">Legacy vault (read-only)</h2>
          <p className="font-mono text-xs break-all">{legacy}</p>
          <p className="text-[11px] leading-relaxed">
            {shortAddr(legacy)} holds ~0.006665 ETH on zkSync. Without the original private key, this dust cannot be
            moved. New operations use the active vault above.
          </p>
        </section>

        <section className="space-y-2 font-mono text-[11px] text-muted-foreground">
          <h2 className="text-[10px] uppercase tracking-[0.22em] text-violet-200">Commands</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <code>npm run vault:create</code> — generate key → .env + vault-registry.json
            </li>
            <li>
              <code>npm run mine:collect:live</code> — honest dust collection (FAIL_CLOSED without gas)
            </li>
            <li>
              <code>npm run vacuum:dust:once</code> — vacuum leftover fees
            </li>
            <li>
              <code>npm run bootstrap:auto</code> — helm auto-bootstrap dry-run
            </li>
          </ul>
        </section>

        <p className="text-center text-[10px] text-muted-foreground">
          <Link to="/" className="underline underline-offset-2">
            home
          </Link>
          {" · "}
          <Link to="/genesis-loan" className="underline underline-offset-2">
            genesis loan
          </Link>
          {" · "}
          <Link to="/live-ledger" className="underline underline-offset-2">
            live ledger
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
