/** Player-side hero creation state, starting with faction and species selection. */
import { type CreationConfig } from "./creation-config.js";

export interface CreationDraft {
  /** UUID-less faction id selected by the player, or "" while undecided. */
  factionId: string;
  /** Compendium UUID of the selected species, or "" while undecided. */
  speciesUuid: string;
}

/** Ordered steps shown to the player; only implemented ones are exposed for now. */
export const CREATION_STEPS = ["faction", "species"] as const;
export type CreationStep = (typeof CREATION_STEPS)[number];

export function createDraft(): CreationDraft {
  return { factionId: "", speciesUuid: "" };
}

/** Visible steps according to the GM's rules (faction step only when factions exist). */
export function visibleSteps(config: CreationConfig): CreationStep[] {
  return config.factions.length > 0 ? ["faction", "species"] : ["species"];
}

export function withDraftFaction(draft: CreationDraft, factionId: string): CreationDraft {
  return { ...draft, factionId };
}

export function withDraftSpecies(draft: CreationDraft, speciesUuid: string): CreationDraft {
  return { ...draft, speciesUuid };
}

/** Clears the chosen species when it is no longer available to the chosen faction. */
export function withValidDraftSpecies(
  draft: CreationDraft,
  availableUuids: readonly string[],
): CreationDraft {
  return availableUuids.includes(draft.speciesUuid) ? draft : { ...draft, speciesUuid: "" };
}
