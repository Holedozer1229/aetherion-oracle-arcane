import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import logo from "@/assets/unicornos-logo.jpg";

const Auth = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Redirect if already signed in
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/", { replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      if (session) navigate("/", { replace: true });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("A signal awaits in your inbox. Confirm to enter the construct.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("The construct opens.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown disturbance.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const signInGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        const msg = result.error instanceof Error ? result.error.message : String(result.error);
        toast.error(msg || "Google sign-in failed.");
        setGoogleLoading(false);
        return;
      }
      if (result.redirected) return; // browser navigates away
      // Tokens received → onAuthStateChange will redirect.
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed.";
      toast.error(msg);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 text-foreground">
      <div className="w-full max-w-md border-rune rounded-sm bg-card/60 backdrop-blur-md shadow-deep p-6 sm:p-8 animate-fade-in">
        <div className="flex flex-col items-center mb-6">
          <div className="relative w-24 h-24 flex items-center justify-center mb-3">
            <div className="absolute inset-0 logo-halo blur-xl animate-pulse-glow" aria-hidden />
            <img src={logo} alt="UnicornOS" className="relative w-full h-full object-contain drop-shadow-[0_0_18px_hsl(var(--neon-cyan)/0.55)]" />
          </div>
          <h1 className="font-display text-xl gradient-neon-text tracking-[0.3em] text-center">
            ENTER THE CONSTRUCT
          </h1>
          <p className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground mt-1 italic">
            Aetherion · 15 queries / day, free
          </p>
        </div>

        <button
          type="button"
          onClick={signInGoogle}
          disabled={googleLoading || loading}
          className="w-full mb-4 flex items-center justify-center gap-3 px-4 py-2.5 rounded-sm border border-border bg-secondary/60 hover:bg-secondary hover:text-gold font-display uppercase tracking-widest text-xs transition-colors disabled:opacity-50"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
            <path fill="#FFC107" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/>
            <path fill="#FF3D00" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.92v2.34A9 9 0 0 0 9 18Z" transform="translate(0 0) scale(1) rotate(0)" opacity=".0"/>
            <path fill="#4CAF50" d="M3.97 10.71A5.41 5.41 0 0 1 3.68 9c0-.6.1-1.17.29-1.71V4.96H.92A8.99 8.99 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3.01-2.33Z"/>
            <path fill="#1976D2" d="M9 3.58c1.32 0 2.5.45 3.44 1.34l2.58-2.58A8.97 8.97 0 0 0 9 0 9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/>
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.92v2.34A9 9 0 0 0 9 18Z"/>
          </svg>
          {googleLoading ? "Connecting…" : "Continue with Google"}
        </button>

        <div className="flex items-center gap-3 my-4 text-[10px] uppercase tracking-widest text-muted-foreground/70">
          <div className="flex-1 h-px bg-border" />
          or
          <div className="flex-1 h-px bg-border" />
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="font-display text-[10px] uppercase tracking-widest text-gold">Signal (Email)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="mt-1 w-full bg-input border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="you@construct.io"
            />
          </div>
          <div>
            <label className="font-display text-[10px] uppercase tracking-widest text-gold">Cipher (Password)</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              className="mt-1 w-full bg-input border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full px-5 py-2.5 rounded-sm font-display uppercase tracking-widest text-sm bg-primary text-primary-foreground hover:glow disabled:opacity-50 transition-all"
          >
            {loading ? "Channeling…" : mode === "signin" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="mt-4 w-full text-xs text-muted-foreground hover:text-gold transition-colors"
        >
          {mode === "signin"
            ? "No account yet? Awaken one →"
            : "Already initiated? Sign in →"}
        </button>

        {mode === "signin" && (
          <button
            type="button"
            disabled={resetLoading || !email}
            onClick={async () => {
              if (!email) { toast.error("Enter your signal (email) first."); return; }
              setResetLoading(true);
              try {
                const { error } = await supabase.auth.resetPasswordForEmail(email, {
                  redirectTo: `${window.location.origin}/reset-password`,
                });
                if (error) throw error;
                toast.success("A recovery signal has been dispatched. Check your inbox.");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Failed to send recovery signal.");
              } finally {
                setResetLoading(false);
              }
            }}
            className="mt-2 w-full text-[11px] text-muted-foreground hover:text-gold transition-colors disabled:opacity-50"
          >
            {resetLoading ? "Dispatching…" : "Forgot your cipher? Send recovery signal →"}
          </button>
        )}

        <p className="mt-6 text-[10px] uppercase tracking-widest text-muted-foreground/60 text-center italic">
          Free seekers consult the Oracle 15× per day.
        </p>
      </div>
    </div>
  );
};

export default Auth;
