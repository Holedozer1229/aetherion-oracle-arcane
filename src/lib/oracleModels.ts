/**
 * Selectable reasoning engines for the main-page oracle chat.
 * `local` runs entirely in the browser (no account needed); the rest stream
 * through the chat-stream backend and require a signed-in seeker.
 */
export type OracleModel = {
  id: string;
  label: string;
  blurb: string;
  local?: boolean;
  /** Model id sent to the backend; omitted means "use the configured default". */
  remoteModel?: string;
};

export const ORACLE_MODELS: OracleModel[] = [
  {
    id: "caduceus-local",
    label: "Caduceus (on-host)",
    blurb: "Deterministic twin-staff reasoning in this tab. No account, no network.",
    local: true,
  },
  {
    id: "aetherion",
    label: "Aetherion Oracle",
    blurb: "The configured Aetherion engine — mythic register, longer articulation.",
  },
  {
    id: "aetherion-oracle-v5",
    label: "Aetherion v5 native",
    blurb: "Native glyph oracle: english + sigil + theme.",
    remoteModel: "aetherion-oracle-v5",
  },
  {
    id: "llama-3.3-70b",
    label: "Llama 3.3 70B",
    blurb: "Fast, wide general reasoning for research-style questions.",
    remoteModel: "llama-3.3-70b-versatile",
  },
];

export const DEFAULT_ORACLE_MODEL = ORACLE_MODELS[0].id;
