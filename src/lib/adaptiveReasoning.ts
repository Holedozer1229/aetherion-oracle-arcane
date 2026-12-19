/** Bounded task profiling for adaptive context selection and answer checks. */
export type ReasoningMode = "direct" | "structured" | "verify";

export interface ReasoningProfile {
  complexity: number;
  mode: ReasoningMode;
  maxContextChars: number;
  recentMessages: number;
  maxRetrieved: number;
  checks: string[];
}

const COMPLEX_TASK = /\b(analy[sz]e|compare|design|debug|derive|evaluate|explain why|implement|optimi[sz]e|plan|prove|reason|review|solve|trade.?offs|verify)\b/i;
const MULTISTEP = /\b(first|then|finally|step.?by.?step|multiple|several|end.?to.?end|all of|both|and then)\b/i;
const HIGH_STAKES = /\b(private key|seed phrase|wallet|cryptograph|medical|legal|financial|invest|transaction|broadcast|security|exploit)\b/i;

export function assessReasoningTask(input: string): ReasoningProfile {
  const text = input.trim();
  const words = text.match(/\S+/g)?.length ?? 0;
  const clauses = (text.match(/[;\n]|\b(?:and|then|because|although|while)\b/gi) ?? []).length;
  const questions = (text.match(/\?/g) ?? []).length;
  let complexity = Math.min(0.25, words / 400) + Math.min(0.25, clauses * 0.04);
  if (COMPLEX_TASK.test(text)) complexity += 0.25;
  if (MULTISTEP.test(text)) complexity += 0.15;
  if (questions > 1) complexity += 0.1;
  if (HIGH_STAKES.test(text)) complexity += 0.2;
  complexity = Math.min(1, complexity);

  const highStakes = HIGH_STAKES.test(text);
  const mode: ReasoningMode = highStakes ? "verify" : complexity >= 0.4 ? "structured" : "direct";
  return {
    complexity,
    mode,
    // Bigger requests retain more history; strict caps avoid unbounded prompts.
    maxContextChars: Math.round(12_000 + complexity * 28_000),
    recentMessages: Math.round(8 + complexity * 12),
    maxRetrieved: Math.round(4 + complexity * 8),
    checks: highStakes
      ? ["verify assumptions and evidence", "state limits; do not claim unperformed actions"]
      : complexity >= 0.4
        ? ["cover each requested part", "check dependencies and edge cases"]
        : ["answer the question directly"],
  };
}
