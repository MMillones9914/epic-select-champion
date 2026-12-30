/** Player-side hero creation state, starting with the faction selection step. */
import { type CreationConfig } from "./creation-config.js";

export interface CreationDraft {
  /** UUID-less faction id selected by the player, or "" while undecided. */
  factionId: string;
}

/** Ordered steps shown to the player; only implemented ones are exposed for now. */
export const CREATION_STEPS = ["faction"] as const;
export type CreationStep = (typeof CREATION_STEPS)[number];

export function createDraft(): CreationDraft {
  return { factionId: "" };
}

/** Visible steps according to the GM's rules (faction step only when factions exist). */
export function visibleSteps(config: CreationConfig): CreationStep[] {
  return config.factions.length > 0 ? ["faction"] : [];
}

export function withDraftFaction(draft: CreationDraft, factionId: string): CreationDraft {
  return { ...draft, factionId };
}
