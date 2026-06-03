import { useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

export default function CheckoutReturn() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");

  // Refresh subscriber state (webhook should have already updated)
  useEffect(() => {
    supabase.auth.getSession();
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-6">
      <div className="max-w-md w-full text-center space-y-6 border border-primary/30 rounded-lg p-8 bg-card/60 backdrop-blur">
        {sessionId ? (
          <>
            <h1 className="font-display text-3xl text-primary">The rite is sealed.</h1>
            <p className="text-muted-foreground text-sm">
              Your tier is being activated. It may take a moment to propagate.
            </p>
            <p className="font-mono text-[10px] break-all text-muted-foreground/60">{sessionId}</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-3xl text-accent">No session found.</h1>
            <p className="text-muted-foreground text-sm">Return to the aether and try again.</p>
          </>
        )}
        <Link
          to="/"
          className="inline-block px-6 py-2 border border-primary/50 text-primary hover:bg-primary/10 transition rounded font-mono text-sm"
        >
          ← return to the aether
        </Link>
      </div>
    </main>
  );
}
