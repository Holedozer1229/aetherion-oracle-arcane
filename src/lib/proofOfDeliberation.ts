/**
 * B2B Proof-of-Deliberation — cryptographic proof a human reviewed an AI artifact
 * with minimum dwell time, scroll depth, and explicit clause acknowledgements.
 */

export const DEFAULT_MIN_DWELL_MS = 8_000;
export const DEFAULT_MIN_SCROLL_PCT = 85;

export type DeliberationClause = {
  id: string;
  label: string;
  required: boolean;
};

export const DEFAULT_DELIBERATION_CLAUSES: DeliberationClause[] = [
  {
    id: "read_full",
    label: "I read the full AI-generated output above, not just the summary.",
    required: true,
  },
  {
    id: "understand_risk",
    label: "I understand this output may be wrong, incomplete, or biased — and I accept accountability for acting on it.",
    required: true,
  },
  {
    id: "no_auto_approve",
    label: "I did not use auto-approve, bulk-accept, or keyboard shortcuts to skip review.",
    required: true,
  },
  {
    id: "org_policy",
    label: "This approval is consistent with my organization's AI use policy.",
    required: true,
  },
];

export const DEMO_AI_ARTIFACT = `AI Policy Recommendation — Draft v3.2

Summary: Approve automated disbursement of vendor payments under $25,000 when invoice OCR confidence ≥ 94% and vendor is on the approved list.

Risk flags:
• Model was trained on 2022–2024 invoices; new vendor categories may be misclassified.
• Two false positives in pilot ($18,400 and $22,100) were caught manually — not by the model.
• Regulatory review for healthcare vendors (HIPAA) is NOT included in this automation scope.

Recommended human controls:
1. Dual approval for any first-time vendor regardless of amount.
2. Weekly spot-check of 5% of auto-approved payments.
3. Hard block on payments to vendors added in the last 14 days.

By approving, you attest that finance leadership has reviewed the pilot metrics and accepted residual risk for Q4.`;

export type DeliberationMetrics = {
  dwellMs: number;
  scrollDepthPct: number;
  acknowledgedClauseIds: string[];
};

export type DeliberationCommitmentInput = DeliberationMetrics & {
  organization: string;
  reviewerId: string;
  artifactText: string;
  minDwellMs?: number;
  minScrollPct?: number;
  nonce: string;
  issuedAtMs: number;
};

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashArtifact(artifactText: string): Promise<string> {
  return sha256Hex(artifactText.trim());
}

export function requiredClauseIds(clauses: DeliberationClause[] = DEFAULT_DELIBERATION_CLAUSES): string[] {
  return clauses.filter((c) => c.required).map((c) => c.id);
}

export function validateDeliberationMetrics(
  metrics: DeliberationMetrics,
  options?: { minDwellMs?: number; minScrollPct?: number; clauses?: DeliberationClause[] },
): { ok: true } | { ok: false; reason: string } {
  const minDwell = options?.minDwellMs ?? DEFAULT_MIN_DWELL_MS;
  const minScroll = options?.minScrollPct ?? DEFAULT_MIN_SCROLL_PCT;
  const clauses = options?.clauses ?? DEFAULT_DELIBERATION_CLAUSES;
  const required = requiredClauseIds(clauses);

  if (metrics.dwellMs < minDwell) {
    return { ok: false, reason: `Minimum review time not met (${metrics.dwellMs}ms < ${minDwell}ms).` };
  }
  if (metrics.scrollDepthPct < minScroll) {
    return {
      ok: false,
      reason: `Scroll the full artifact (${metrics.scrollDepthPct}% < ${minScroll}% required).`,
    };
  }
  for (const id of required) {
    if (!metrics.acknowledgedClauseIds.includes(id)) {
      return { ok: false, reason: `Required acknowledgement missing: ${id}` };
    }
  }
  return { ok: true };
}

/** Canonical commitment string — must match deliberation-seal edge function. */
export function buildCommitmentPayload(input: DeliberationCommitmentInput & { artifactHash: string }): string {
  const minDwell = input.minDwellMs ?? DEFAULT_MIN_DWELL_MS;
  const minScroll = input.minScrollPct ?? DEFAULT_MIN_SCROLL_PCT;
  const clauses = [...input.acknowledgedClauseIds].sort().join(",");
  return [
    input.organization.trim().toLowerCase(),
    input.reviewerId.trim().toLowerCase(),
    input.artifactHash,
    String(input.dwellMs),
    String(minDwell),
    String(input.scrollDepthPct),
    String(minScroll),
    clauses,
    input.nonce,
    String(input.issuedAtMs),
  ].join("::");
}

export async function computeDeliberationCommitment(
  input: DeliberationCommitmentInput,
): Promise<{ artifactHash: string; commitmentHash: string; payload: string }> {
  const artifactHash = await hashArtifact(input.artifactText);
  const payload = buildCommitmentPayload({ ...input, artifactHash });
  const commitmentHash = await sha256Hex(payload);
  return { artifactHash, commitmentHash, payload };
}

export function randomNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function deliberationVerifyUrl(origin: string, nonce: string, hash: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}/verify/deliberation?nonce=${encodeURIComponent(nonce)}&hash=${encodeURIComponent(hash)}`;
}

export function formatDwell(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}
