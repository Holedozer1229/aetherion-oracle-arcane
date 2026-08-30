/** Client mirror of Caduceus sealed-spread layouts (server: caduceusTarotInterpret). */
export type SpreadId =
  | "past_present_future"
  | "situation_action_outcome"
  | "mind_body_spirit"
  | "crossroads";

export const TAROT_SPREADS: {
  id: SpreadId;
  label: string;
  hint: string;
}[] = [
  { id: "past_present_future", label: "Past · Present · Future", hint: "Classic sealed arc" },
  { id: "situation_action_outcome", label: "Situation · Action · Outcome", hint: "Decision braid" },
  { id: "mind_body_spirit", label: "Mind · Body · Spirit", hint: "Twin-current scan" },
  { id: "crossroads", label: "Crossroads", hint: "Path A · Path B · Counsel" },
];
