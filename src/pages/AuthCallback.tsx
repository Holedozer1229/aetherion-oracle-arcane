/**
 * OAuth / magic-link return page.
 * Exchanges the PKCE ?code= for a session (or accepts hash tokens), then routes home.
 *
 * Race safety: the Supabase client runs detectSessionInUrl at init and may
 * auto-exchange the ?code= before this component mounts. We therefore wait for
 * the auto-detect to settle and only exchange manually as a fallback — never
 * racing it — and re-check the session if a manual exchange fails, since the
 * auto-detect may have won.
 */
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PageHead } from "@/components/PageHead";
import { trackEvent } from "@/lib/funnel";

async function settledSession(timeoutMs = 2500): Promise<boolean> {
  const start = Date.now();
  for (;;) {
    const { data } = await supabase.auth.getSession();
    if (data.session) return true;
    if (Date.now() - start > timeoutMs) return false;
    await new Promise((r) => setTimeout(r, 150));
  }
}

export default function AuthCallback() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"working" | "ok" | "error">("working");
  const [detail, setDetail] = useState("Completing Google sign-in…");

  useEffect(() => {
    let cancelled = false;
    const done = () => {
      if (cancelled) return;
      // Strip code from the address bar so refresh doesn't re-exchange.
      window.history.replaceState({}, document.title, "/auth/callback");
      void trackEvent("auth_completed", { via: "google_oauth" });
      setStatus("ok");
      setDetail("Construct awake. Entering the Aether…");
      window.setTimeout(() => navigate("/", { replace: true }), 350);
    };
    const fail = (msg: string) => {
      if (cancelled) return;
      setStatus("error");
      setDetail(msg);
    };

    // If the client's auto-detect signs us in, ride it home immediately.
    const { data: sub } = supabase.auth.onAuthStateChange((evt, session) => {
      if (evt === "SIGNED_IN" && session) done();
    });

    (async () => {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const errDesc =
          url.searchParams.get("error_description") ||
          url.searchParams.get("error") ||
          "";
        if (errDesc) {
          fail(decodeURIComponent(errDesc.replace(/\+/g, " ")));
          return;
        }

        // Let detectSessionInUrl settle before touching the code ourselves.
        if (await settledSession()) {
          done();
          return;
        }

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            // Auto-detect may have consumed the verifier first; re-check.
            if (await settledSession(1200)) {
              done();
              return;
            }
            throw error;
          }
          done();
          return;
        }

        // No code: implicit/hash flow or already handled.
        if (await settledSession(1200)) {
          done();
          return;
        }
        fail("No session returned from Google. Try again, or use email sign-in.");
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Google sign-in failed.";
        // One last look before declaring failure — the session may have landed.
        if (await settledSession(800)) {
          done();
          return;
        }
        fail(msg);
      }
    })();

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-5 text-foreground">
      <PageHead title="Signing in — Aetherion" description="Completing OAuth sign-in." path="/auth/callback" />
      <div className="w-full max-w-md border border-primary/30 bg-card/40 p-8 text-center backdrop-blur">
        <p className="font-tech text-[10px] tracking-[0.28em] text-primary">
          {status === "working" ? "OAUTH :: EXCHANGE" : status === "ok" ? "OAUTH :: OK" : "OAUTH :: FAIL"}
        </p>
        <h1 className="font-saga mt-4 text-2xl tracking-wider">
          {status === "error" ? "Gate refused" : "Opening the construct"}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">{detail}</p>
        {status === "error" && (
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link
              to="/auth"
              className="inline-block border border-primary/40 px-4 py-2 font-display text-[10px] tracking-[0.18em] text-primary hover:bg-primary/10"
            >
              Back to sign-in
            </Link>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-tech text-[10px] uppercase tracking-widest text-muted-foreground hover:text-[hsl(var(--neon-cyan))]"
            >
              Retry exchange →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
