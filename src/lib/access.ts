import type { AccessLevel } from "./data/types";

/**
 * An entitlement grant. Plain strings are perpetual (one-time purchases);
 * grant objects may carry an expiry (membership grants), which canAccess
 * compares to now on every check — fail-closed.
 */
export type ExpirableGrant = { grant: string; expiresAt?: Date | null };
export type GrantInput = string | ExpirableGrant;

/**
 * Tier hierarchy: a grant ranked at or above the resource's tier covers it.
 * Unknown tiers have no rank and always deny.
 */
const TIER_RANK: Record<AccessLevel, number> = {
  free: 0,
  starter: 1,
  pro: 2,
};

// Grants that confer all-access coverage up to the given rank.
const ALL_ACCESS_GRANT_RANK: Record<string, number> = {
  "*": TIER_RANK.pro,
  "bundle-all-access": TIER_RANK.pro,
  pro: TIER_RANK.pro,
};

// membership/<plan> grants are owned by subscriptions. Unknown plans deny.
const MEMBERSHIP_PLAN_RANK: Record<string, number> = {
  starter: TIER_RANK.starter,
  pro: TIER_RANK.pro,
};

export function pathCovers(grant: string, resourceId: string): boolean {
  if (grant === "*" || grant === "bundle-all-access" || grant === "pro") return true;
  const normalizedGrant = grant.endsWith("/") ? grant.slice(0, -1) : grant;
  return resourceId === normalizedGrant || resourceId.startsWith(normalizedGrant + "/");
}

function isKnownAccessLevel(level: unknown): level is AccessLevel {
  return typeof level === "string" && level in TIER_RANK;
}

/**
 * Rank of a tier-style grant, or null when the grant is not tier-style.
 * Path grants (e.g. "course/ai-for-beginners") are tier-agnostic: they cover
 * whatever tier the matched resource carries. Unknown membership plans deny.
 */
function tierGrantRank(grant: string): number | null {
  if (ALL_ACCESS_GRANT_RANK[grant] !== undefined) return ALL_ACCESS_GRANT_RANK[grant];
  if (grant.startsWith("membership/")) {
    return MEMBERSHIP_PLAN_RANK[grant.slice("membership/".length)] ?? null;
  }
  return null;
}

function resolveGrant(input: GrantInput, now: Date): ExpirableGrant | null {
  const g = typeof input === "string" ? { grant: input, expiresAt: null } : input;
  if (g.expiresAt && g.expiresAt.getTime() <= now.getTime()) return null;
  return g;
}

export function canAccess(
  resource: { id: string; access_level: AccessLevel },
  grants: GrantInput[],
  now: Date = new Date(),
): boolean {
  // Fail closed: an unknown tier is never granted by any grant.
  if (!isKnownAccessLevel(resource.access_level)) return false;
  if (resource.access_level === "free") return true;

  return grants.some((input) => {
    const g = resolveGrant(input, now);
    if (!g) return false; // expired or dangling membership grant

    const rank = tierGrantRank(g.grant);
    if (rank !== null) return rank >= TIER_RANK[resource.access_level];
    return pathCovers(g.grant, resource.id);
  });
}
