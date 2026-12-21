import type { RoleId } from "./config.js";

export interface RoleMeta {
  id: RoleId;
  labelKey: string;
  icon: string;
}

export interface FilterMeta {
  id: "all" | "tank" | "melee" | "ranged" | "healer";
  labelKey: string;
  icon: string;
}

/** The four combat roles requested by the design, plus the fallback for unassigned actors. */
export const ROLES: readonly RoleMeta[] = [
  { id: "tank", labelKey: "EPIC_SELECT.roles.tank", icon: "fa-solid fa-shield-halved" },
  { id: "melee", labelKey: "EPIC_SELECT.roles.melee", icon: "fa-solid fa-sword" },
  { id: "ranged", labelKey: "EPIC_SELECT.roles.ranged", icon: "fa-solid fa-bow-arrow" },
  { id: "healer", labelKey: "EPIC_SELECT.roles.healer", icon: "fa-solid fa-cross" },
  { id: "unassigned", labelKey: "EPIC_SELECT.roles.unassigned", icon: "fa-solid fa-circle-question" },
];

export const ROLE_MAP: Record<RoleId, RoleMeta> = Object.fromEntries(
  ROLES.map((role) => [role.id, role]),
) as Record<RoleId, RoleMeta>;

/** The top filter bar deliberately omits "unassigned": those champions live under "All". */
export const FILTERS: readonly FilterMeta[] = [
  { id: "all", labelKey: "EPIC_SELECT.roles.all", icon: "fa-solid fa-layer-group" },
  ...ROLES.filter((role): role is RoleMeta & { id: FilterMeta["id"] } => role.id !== "unassigned"),
];

export type RoleFilter = FilterMeta["id"];
