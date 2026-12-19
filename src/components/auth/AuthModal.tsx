import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { getUserMemory, saveUserMemory } from "@/lib/userMemory";
import { ShieldCheck, UserCheck, LogIn, UserPlus, KeyRound, Check, LogOut, Sparkles } from "lucide-react";

async function withAuthTimeout<T>(request: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("The account service did not respond. Check your connection and try again.")), 20_000);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onOpenChange }) => {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [handle, setHandle] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUser(session?.user ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_evt, session) => {
      setCurrentUser(session?.user ?? null);
      if (session?.user) {
        saveUserMemory({
          profile: {
            ...getUserMemory().profile,
            email: session.user.email,
          },
        });
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!email || !password) {
      toast.error("Please provide both email and password.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await withAuthTimeout(supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              handle: handle.trim() || email.split("@")[0],
            },
          },
        }));
        if (error) throw error;
        toast.success(data.session
          ? "Account created and signed in."
          : "Account created. Check your inbox for the confirmation link.");
        if (data.user) {
          saveUserMemory({
            profile: {
              ...getUserMemory().profile,
              email: data.user.email,
              handle: handle.trim() || email.split("@")[0],
            },
          });
        }
        if (data.session) onOpenChange(false);
      } else {
        const { data, error } = await withAuthTimeout(supabase.auth.signInWithPassword({ email, password }));
        if (error) throw error;
        toast.success("Welcome back, Sovereign Seeker.");
        if (data.user) {
          saveUserMemory({
            profile: {
              ...getUserMemory().profile,
              email: data.user.email,
            },
          });
        }
        onOpenChange(false);
      }
    } catch (err: any) {
      toast.error(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out. Sovereign local mode active.");
    setCurrentUser(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-[#0a0f1d] border border-cyan-500/30 text-slate-100 p-6 shadow-2xl shadow-cyan-950/50">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <DialogTitle className="text-lg font-bold text-slate-100">
              {currentUser ? "Sovereign Identity" : mode === "signup" ? "Initiate Sovereign Account" : "Access Sanctuary"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {currentUser
              ? "Your cryptographic session is synchronized with persistent Caduceus memory."
              : "Sync your personal memory, custom knowledge graph, and subscription across all nodes."}
          </DialogDescription>
        </DialogHeader>

        {currentUser ? (
          <div className="space-y-4 pt-2">
            <div className="p-4 rounded-lg bg-cyan-950/20 border border-cyan-800/40 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Authenticated Email:</span>
                <span className="font-mono text-cyan-300 font-semibold">{currentUser.email}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">User ID:</span>
                <span className="font-mono text-[10px] text-slate-400 truncate max-w-[180px]">{currentUser.id}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Persistent Memory:</span>
                <span className="text-emerald-400 font-medium flex items-center gap-1">
                  <Check className="h-3 w-3" /> Synchronized
                </span>
              </div>
            </div>

            <Button
              onClick={handleSignOut}
              variant="outline"
              className="w-full border-red-500/30 text-red-400 hover:bg-red-950/30 hover:text-red-300 text-xs py-2"
            >
              <LogOut className="h-3.5 w-3.5 mr-2" /> Disconnect & Return to Guest Local Mode
            </Button>
          </div>
        ) : (
          <form onSubmit={handleAuth} className="space-y-3 pt-2">
            {mode === "signup" && (
              <div>
                <label className="text-[11px] text-muted-foreground font-medium block mb-1">Sovereign Handle / Moniker</label>
                <input
                  type="text"
                  placeholder="e.g. Seeker_42"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-[#0d1424] border border-cyan-900/60 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
                />
              </div>
            )}

            <div>
              <label className="text-[11px] text-muted-foreground font-medium block mb-1">Email Address</label>
              <input
                type="email"
                placeholder="seeker@aetherion.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 bg-[#0d1424] border border-cyan-900/60 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground font-medium block mb-1">Password</label>
              <input
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 bg-[#0d1424] border border-cyan-900/60 rounded-md text-slate-200 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-semibold py-2 text-xs transition-all shadow-md shadow-cyan-900/40"
            >
              {loading ? (
                "Processing..."
              ) : mode === "signup" ? (
                <span className="flex items-center gap-1.5">
                  <UserPlus className="h-3.5 w-3.5" /> Create Sovereign Profile
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <LogIn className="h-3.5 w-3.5" /> Sign In to Sanctuary
                </span>
              )}
            </Button>

            <div className="pt-2 flex justify-between items-center text-[11px]">
              <button
                type="button"
                onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
                className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
              >
                {mode === "signup" ? "Already have an identity? Sign in" : "Need an account? Sign up"}
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                Continue as Guest
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
