import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";

type SettingRow = { key: string; value: unknown; updated_at: string };

type FieldDef = {
  key: string;
  label: string;
  description: string;
  kind: "text" | "textarea" | "number";
  placeholder?: string;
  secret?: boolean;
};

const FIELDS: FieldDef[] = [
  {
    key: "AI_MODEL",
    label: "AI model",
    description:
      "Lovable AI Gateway model id. Default: google/gemini-3-flash-preview. Try google/gemini-2.5-pro, openai/gpt-5, openai/gpt-5-mini.",
    kind: "text",
    placeholder: "google/gemini-3-flash-preview",
  },
  {
    key: "ORACLE_TEMPERATURE",
    label: "Oracle temperature",
    description: "Sampling temperature (0–2). Higher = more poetic/chaotic.",
    kind: "number",
    placeholder: "0.85",
  },
  {
    key: "ORACLE_MAX_TOKENS",
    label: "Oracle max tokens",
    description: "Maximum tokens per oracle reading.",
    kind: "number",
    placeholder: "1024",
  },
  {
    key: "ORACLE_SYSTEM_EXTRA",
    label: "Oracle system prompt addendum",
    description: "Optional text appended to the oracle system prompt.",
    kind: "textarea",
    placeholder: "Speak with the cadence of a 13th-century mystic…",
  },
  {
    key: "ADMIN_LLM_BASE_URL",
    label: "Custom LLM base URL (optional)",
    description: "If set with model + key, overrides Lovable AI gateway entirely.",
    kind: "text",
    placeholder: "https://api.openai.com/v1",
  },
  {
    key: "ADMIN_LLM_MODEL",
    label: "Custom LLM model (optional)",
    description: "Model id used with the custom base URL above.",
    kind: "text",
    placeholder: "gpt-4o-mini",
  },
  {
    key: "ADMIN_LLM_API_KEY",
    label: "Custom LLM API key (optional)",
    description: "Stored in the database. Use a low-privilege key.",
    kind: "text",
    secret: true,
  },
];

function unwrap(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object" && v && "value" in (v as any)) {
    const inner = (v as any).value;
    return inner == null ? "" : String(inner);
  }
  return JSON.stringify(v);
}

export default function AdminSettings() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<SettingRow[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  const byKey = useMemo(() => Object.fromEntries(rows.map((r) => [r.key, r])), [rows]);

  async function refresh() {
    const { data, error } = await supabase
      .from("app_settings")
      .select("key,value,updated_at");
    if (error) {
      toast.error("Failed to load settings", { description: error.message });
      return;
    }
    const list = (data ?? []) as SettingRow[];
    setRows(list);
    const next: Record<string, string> = {};
    for (const f of FIELDS) {
      const row = list.find((r) => r.key === f.key);
      next[f.key] = unwrap(row?.value);
    }
    setValues(next);
  }

  useEffect(() => {
    (async () => {
      const { data: ses } = await supabase.auth.getSession();
      const uid = ses.session?.user.id;
      if (!uid) {
        setLoading(false);
        return;
      }
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", uid);
      const admin = (roles ?? []).some((r: any) => r.role === "admin");
      setIsAdmin(admin);
      if (admin) await refresh();
      setLoading(false);
    })();
  }, []);

  async function save(field: FieldDef) {
    setSaving(field.key);
    const raw = values[field.key]?.trim() ?? "";
    try {
      if (raw === "") {
        await supabase.from("app_settings").delete().eq("key", field.key);
        toast.success(`Cleared ${field.key}`);
      } else {
        const value =
          field.kind === "number" && raw !== "" && !Number.isNaN(Number(raw))
            ? { value: Number(raw) }
            : { value: raw };
        const { error } = await supabase
          .from("app_settings")
          .upsert({ key: field.key, value }, { onConflict: "key" });
        if (error) throw error;
        toast.success(`Saved ${field.key}`);
      }
      await refresh();
    } catch (e: any) {
      toast.error("Save failed", { description: e?.message ?? String(e) });
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <p className="text-muted-foreground">Loading…</p>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Admins only</CardTitle>
            <CardDescription>
              You need the admin role to view or change oracle parameters.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/" className="underline">
              Return home
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Oracle Settings</h1>
          <p className="text-muted-foreground text-sm">
            Runtime overrides for AI model and oracle parameters. Saved values take
            effect within ~15s for new requests. Blank a field and save to revert to
            the env default.
          </p>
        </header>

        {FIELDS.map((f) => {
          const row = byKey[f.key];
          const dirty = (values[f.key] ?? "") !== unwrap(row?.value);
          return (
            <Card key={f.key}>
              <CardHeader>
                <CardTitle className="text-lg">{f.label}</CardTitle>
                <CardDescription>{f.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label htmlFor={f.key} className="font-mono text-xs">
                  {f.key}
                </Label>
                {f.kind === "textarea" ? (
                  <Textarea
                    id={f.key}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    rows={4}
                  />
                ) : (
                  <Input
                    id={f.key}
                    type={f.secret ? "password" : f.kind === "number" ? "number" : "text"}
                    value={values[f.key] ?? ""}
                    onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                  />
                )}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {row
                      ? `Last updated ${new Date(row.updated_at).toLocaleString()}`
                      : "Using env default"}
                  </span>
                  <Button
                    size="sm"
                    onClick={() => save(f)}
                    disabled={saving === f.key || !dirty}
                  >
                    {saving === f.key ? "Saving…" : dirty ? "Save" : "Saved"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
