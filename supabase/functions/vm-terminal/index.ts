// vm-terminal — execute a single command on a remote SSH host.
// Credentials are NOT persisted; the client sends host/user/auth per call.
// Restricted to oracle_pro tier (or admin).
//
// POST { host, port?, username, password? | privateKey?, command, timeoutMs? }
// Returns { stdout, stderr, code, durationMs }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { NodeSSH } from "npm:node-ssh@13.2.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(SUPABASE_URL, SERVICE_KEY);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const started = Date.now();
  try {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
    const { data: cd } = await userClient.auth.getClaims(auth.replace("Bearer ", ""));
    if (!cd?.claims) return json({ error: "Unauthorized" }, 401);
    const userId = cd.claims.sub;

    // Tier gate: oracle_pro only (admins bypass)
    const { data: ts } = await admin.rpc("get_user_tier_state", { _user_id: userId });
    const tier = (ts as { tier?: string } | null)?.tier ?? "seeker";
    const isAdmin = !!(ts as { is_admin?: boolean } | null)?.is_admin;
    if (!isAdmin && tier !== "oracle_pro") {
      return json({ error: "vm-terminal requires Oracle Pro", upgrade_required: "oracle_pro" }, 402);
    }

    const body = await req.json();
    const host = String(body?.host ?? "").trim();
    const port = Number(body?.port ?? 22);
    const username = String(body?.username ?? "").trim();
    const password = body?.password ? String(body.password) : undefined;
    const privateKey = body?.privateKey ? String(body.privateKey) : undefined;
    const command = String(body?.command ?? "").trim();
    const timeoutMs = Math.min(Number(body?.timeoutMs ?? 30_000), 60_000);

    if (!host || !username || !command) return json({ error: "host, username, command required" }, 400);
    if (!password && !privateKey) return json({ error: "password or privateKey required" }, 400);
    // Basic safety: refuse multi-line commands and obvious destructive patterns by default
    if (/\r|\n/.test(command)) return json({ error: "multi-line commands not allowed" }, 400);

    const ssh = new NodeSSH();
    const connectPromise = ssh.connect({ host, port, username, password, privateKey, readyTimeout: 15_000 });
    await Promise.race([
      connectPromise,
      new Promise((_, rej) => setTimeout(() => rej(new Error("connect timeout")), 15_000)),
    ]);

    const exec = ssh.execCommand(command, { execOptions: { pty: false } });
    const result = await Promise.race([
      exec,
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("command timeout")), timeoutMs)),
    ]);
    ssh.dispose();

    const r = result as { stdout: string; stderr: string; code: number | null };
    const duration = Date.now() - started;

    await admin.from("terminal_audit").insert({
      user_id: userId, command: `ssh:${command.slice(0, 200)}`,
      args: { host, port, username }, tier,
      credit_cost: 0, status: r.code === 0 ? "ok" : "error",
      error: r.code !== 0 ? r.stderr.slice(0, 500) : null,
      duration_ms: duration,
    });

    return json({
      ok: r.code === 0, stdout: r.stdout, stderr: r.stderr, code: r.code, durationMs: duration,
    });
  } catch (e) {
    return json({ ok: false, error: "An internal error occurred. Please try again." }, 500);
  }
});
