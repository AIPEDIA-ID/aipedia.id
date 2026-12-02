/**
 * Support tooling for membership operations (D7).
 *
 * Direct Drizzle access to grant / revoke / extend entitlements and read a
 * member's status by email. Framework-agnostic core (every function takes a
 * db handle) so the CLI and the test suite share the exact code path.
 *
 * Usage: see ops/member-ops-cli.ts and `make ops-member-help`.
 */
import { and, eq, asc, desc } from 'drizzle-orm';
import type { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../db/schema';

export type MemberOpsDb = ReturnType<typeof drizzle<typeof schema>>;

/** Discriminated outcome for a single op: never throws for expected failure modes. */
export type MemberOpResult =
  | { ok: true; message: string }
  | { ok: false; reason: 'user_not_found' | 'entitlement_not_found' | 'perpetual_grant' | 'unknown_grant' };

/** Normalized status of one entitlement as shown to support staff. */
export interface GrantStatus {
  grant: string;
  expiresAt: string | null;
  /** `perpetual` (one-time purchase) | `active` (expiry in the future) | `expired` */
  state: 'perpetual' | 'active' | 'expired';
}

export interface MemberStatus {
  user: { id: string; email: string; name: string; image: string | null };
  grants: GrantStatus[];
  memberships: Array<{
    id: number;
    plan: string;
    status: (typeof schema.membershipStatusEnum.enumValues)[number];
    currentPeriodEnd: string;
    canceledAt: string | null;
    midtransSubscriptionId: string;
  }>;
}

/**
 * Shape one entitlement row into a support-facing status. Pure — exported for tests.
 * Fail-closed by convention: an expiry in the past is `expired`, not "active-ish".
 */
export function grantState(grant: string, expiresAt: Date | null, now: Date): GrantStatus {
  if (!expiresAt) return { grant, expiresAt: null, state: 'perpetual' };
  return {
    grant,
    expiresAt: expiresAt.toISOString(),
    state: expiresAt.getTime() > now.getTime() ? 'active' : 'expired',
  };
}

async function resolveUser(db: MemberOpsDb, email: string) {
  const rows = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email.toLowerCase().trim()))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Grant an entitlement to a user by email. The user must already exist
 * (support should not silently create identities). Idempotent on
 * (userId, grant): an existing row gets its expiry replaced.
 */
export async function grantEntitlement(
  db: MemberOpsDb,
  email: string,
  grant: string,
  expiresAt: Date | null = null
): Promise<MemberOpResult> {
  const user = await resolveUser(db, email);
  if (!user) return { ok: false, reason: 'user_not_found' };

  // No unique constraint on (userId, grant) in the schema — upsert manually.
  const existing = await db
    .select({ id: schema.entitlements.id })
    .from(schema.entitlements)
    .where(and(eq(schema.entitlements.userId, user.id), eq(schema.entitlements.grant, grant)));
  if (existing.length > 0) {
    await db
      .update(schema.entitlements)
      .set({ expiresAt })
      .where(eq(schema.entitlements.id, existing[0].id));
  } else {
    await db.insert(schema.entitlements).values({ userId: user.id, grant, expiresAt });
  }

  return {
    ok: true,
    message: `Granted "${grant}"${
      expiresAt ? ` (expires ${expiresAt.toISOString()})` : ' (perpetual)'
    } to ${user.email}`,
  };
}

/** Revoke every entitlement row matching (userId, grant). Missing rows are reported, not an error. */
export async function revokeEntitlement(
  db: MemberOpsDb,
  email: string,
  grant: string
): Promise<MemberOpResult> {
  const user = await resolveUser(db, email);
  if (!user) return { ok: false, reason: 'user_not_found' };

  const deleted = await db
    .delete(schema.entitlements)
    .where(and(eq(schema.entitlements.userId, user.id), eq(schema.entitlements.grant, grant)))
    .returning({ id: schema.entitlements.id });

  if (deleted.length === 0) {
    return { ok: false, reason: 'entitlement_not_found' };
  }
  return { ok: true, message: `Revoked "${grant}" from ${user.email} (${deleted.length} row(s))` };
}

/**
 * Extend an expiring entitlement by `days` from its current expiry (or from
 * now when the expiry already passed). Perpetual grants are a hard error —
 * one-time purchases must stay untouched.
 */
export async function extendEntitlement(
  db: MemberOpsDb,
  email: string,
  grant: string,
  days: number
): Promise<MemberOpResult> {
  const user = await resolveUser(db, email);
  if (!user) return { ok: false, reason: 'user_not_found' };

  const rows = await db
    .select()
    .from(schema.entitlements)
    .where(and(eq(schema.entitlements.userId, user.id), eq(schema.entitlements.grant, grant)))
    .limit(1);
  const current = rows[0];
  if (!current) return { ok: false, reason: 'entitlement_not_found' };
  if (!current.expiresAt) return { ok: false, reason: 'perpetual_grant' };

  const now = new Date();
  const base = current.expiresAt.getTime() > now.getTime() ? current.expiresAt : now;
  const newExpiry = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

  await db
    .update(schema.entitlements)
    .set({ expiresAt: newExpiry })
    .where(eq(schema.entitlements.id, current.id));

  return {
    ok: true,
    message: `Extended "${grant}" for ${user.email} by ${days} day(s) — new expiry ${newExpiry.toISOString()}`,
  };
}

/** Full support view of a member: grants with live/expired state, plus memberships. */
export async function getMemberStatus(db: MemberOpsDb, email: string): Promise<MemberStatus | null> {
  const user = await resolveUser(db, email);
  if (!user) return null;

  const now = new Date();
  const entitlementRows = await db
    .select()
    .from(schema.entitlements)
    .where(eq(schema.entitlements.userId, user.id))
    .orderBy(asc(schema.entitlements.grant));
  const membershipRows = await db
    .select()
    .from(schema.memberships)
    .where(eq(schema.memberships.userId, user.id))
    .orderBy(desc(schema.memberships.createdAt));

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image,
    },
    grants: entitlementRows.map((e) => grantState(e.grant, e.expiresAt, now)),
    memberships: membershipRows.map((m) => ({
      id: m.id,
      plan: m.plan,
      status: m.status,
      currentPeriodEnd: m.currentPeriodEnd.toISOString(),
      canceledAt: m.canceledAt ? m.canceledAt.toISOString() : null,
      midtransSubscriptionId: m.midtransSubscriptionId,
    })),
  };
}
