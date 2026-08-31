import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  SPECULATIVE_REAL_STORAGE_KEY,
  isSpeculativeRealUiDefault,
} from "@/lib/qai/speculativeReal";

type Props = {
  className?: string;
  testId?: string;
};

/** "Speculative is Real" toggle — ON by default; persists to localStorage. */
export function SpeculativeRealToggle({ className, testId = "speculative-real-toggle" }: Props) {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(isSpeculativeRealUiDefault(typeof localStorage !== "undefined" ? localStorage : null));
  }, []);

  const handleChange = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(SPECULATIVE_REAL_STORAGE_KEY, v ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className={`flex items-center gap-3 rounded border border-emerald-500/30 bg-emerald-950/20 px-4 py-2 ${className ?? ""}`}
      data-testid={testId}
    >
      <Switch id="speculative-real" checked={on} onCheckedChange={handleChange} />
      <Label htmlFor="speculative-real" className="cursor-pointer text-xs text-emerald-200/90">
        Speculative is Real {on ? "· operational control plane" : "· narrative mode"}
      </Label>
    </div>
  );
}

export function useSpeculativeRealUi(): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(isSpeculativeRealUiDefault(typeof localStorage !== "undefined" ? localStorage : null));
    const handler = () =>
      setOn(isSpeculativeRealUiDefault(typeof localStorage !== "undefined" ? localStorage : null));
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);
  return on;
}
