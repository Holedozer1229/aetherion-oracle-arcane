import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, AlertTriangle, Cpu } from "lucide-react";

interface Preset {
  label: string;
  baseUrl: string;
  model: string;
  hint: string;
}

const PRESETS: Preset[] = [
  { label: "Ollama (Tailscale)", baseUrl: "http://my-box.ts.net:11434/v1", model: "llama3.3:70b", hint: "Run `ollama serve` then expose via Tailscale" },
  { label: "Ollama (local)", baseUrl: "http://localhost:11434/v1", model: "llama3.1:8b", hint: "Only works if Aetherion runs on the same machine" },
  { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", hint: "Sign up at groq.com for an API key" },
  { label: "Together AI", baseUrl: "https://api.together.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct-Turbo", hint: "together.ai" },
  { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct", hint: "openrouter.ai" },
  { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", hint: "platform.openai.com" },
];

interface Settings {
  provider: "lovable" | "custom";
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  lastOkAt: string | null;
  lastError: string | null;
}

export default function LlmSettingsPanel() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [useCustom, setUseCustom] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("llm-settings", { method: "GET" });
    if (error) toast({ title: "Failed to load", description: error.message, variant: "destructive" });
    if (data) {
      setSettings(data as Settings);
      setUseCustom(data.provider === "custom");
      setBaseUrl(data.baseUrl ?? "");
      setModel(data.model ?? "");
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function save() {
    setSaving(true);
    const payload = useCustom
      ? { provider: "custom", baseUrl, model, apiKey: apiKey || undefined }
      : { provider: "lovable" };
    const { data, error } = await supabase.functions.invoke("llm-settings", { body: payload });
    setSaving(false);
    if (error || (data && !data.ok)) {
      toast({ title: "Save failed", description: (data?.error as string) ?? error?.message ?? "Unknown error", variant: "destructive" });
      return;
    }
    toast({ title: "Saved", description: useCustom ? `Routing oracle calls through ${baseUrl}` : "Using Lovable AI (default)" });
    setApiKey("");
    load();
  }

  async function test() {
    setTesting(true);
    const { data, error } = await supabase.functions.invoke("llm-settings", {
      body: { test: true, provider: "custom", baseUrl, model, apiKey: apiKey || undefined },
    });
    setTesting(false);
    if (error || !data?.ok) {
      toast({ title: "Connection failed", description: (data?.error as string) ?? error?.message ?? "Unknown error", variant: "destructive" });
    } else {
      toast({ title: "Connection OK", description: `Responded in ${data.latencyMs} ms` });
    }
  }

  function applyPreset(p: Preset) {
    setBaseUrl(p.baseUrl);
    setModel(p.model);
  }

  if (loading) {
    return <Card className="flex items-center justify-center p-8"><Loader2 className="h-5 w-5 animate-spin" /></Card>;
  }

  return (
    <Card className="space-y-5 p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" />
            <h2 className="font-semibold">Oracle LLM</h2>
            {settings?.provider === "custom" ? (
              <Badge variant="secondary">Sovereign</Badge>
            ) : (
              <Badge variant="outline">Lovable AI</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Route Aetherion's oracle, dreams, and terminal through your own OpenAI-compatible endpoint (Ollama, Groq, Together, OpenRouter, OpenAI…). Your calls bypass workspace credits and stay on your infra.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="byo-toggle" className="text-xs">BYO</Label>
          <Switch id="byo-toggle" checked={useCustom} onCheckedChange={setUseCustom} />
        </div>
      </header>

      {useCustom && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button key={p.label} variant="outline" size="sm" onClick={() => applyPreset(p)} type="button">
                {p.label}
              </Button>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="base-url" className="text-xs">Base URL (OpenAI-compatible, must end at /v1)</Label>
            <Input id="base-url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.groq.com/openai/v1" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="model" className="text-xs">Model</Label>
            <Input id="model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="llama-3.3-70b-versatile" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="api-key" className="text-xs">
              API key {settings?.hasApiKey && <span className="text-muted-foreground">(stored — leave blank to keep)</span>}
            </Label>
            <Input id="api-key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={settings?.hasApiKey ? "••••••••" : "sk-..."} />
          </div>

          {settings?.lastError && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" />
              <span>Last error: {settings.lastError}</span>
            </div>
          )}
          {settings?.lastOkAt && !settings?.lastError && (
            <div className="flex items-center gap-2 text-xs text-emerald-500">
              <CheckCircle2 className="h-4 w-4" /> Last verified {new Date(settings.lastOkAt).toLocaleString()}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {useCustom && (
          <Button variant="outline" onClick={test} disabled={testing || !baseUrl || !model}>
            {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Test connection
          </Button>
        )}
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {useCustom ? "Save & verify" : "Use Lovable AI"}
        </Button>
      </div>

      <p className="text-[10px] text-muted-foreground">
        Your endpoint must speak the OpenAI <code>/v1/chat/completions</code> protocol. For self-hosted Ollama, expose it via Tailscale (<code>*.ts.net</code>) or Cloudflare Tunnel (https). API keys are encrypted at rest with AES-GCM and never returned to the browser.
      </p>
    </Card>
  );
}
