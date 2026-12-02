/**
 * Membership plan configuration and lifecycle operations (D5).
 *
 * The Midtrans Subscription API needs a stored payment credential before it
 * can schedule recurring charges: the first payment runs through Snap with
 * tokenization enabled (card or GoPay — QRIS/VA cannot auto-debit), and the
 * webhook creates the subscription once that settlement arrives.
 *
 * Framework-agnostic core: every DB function takes a drizzle handle, mirroring
 * ops/member-ops.ts so the API routes and the test suite share one code path.
 */
import { and, desc, eq } from 'drizzle-orm';
import type { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../../db/schema';

export type MembershipDb = ReturnType<typeof drizzle<typeof schema>>;
export type MembershipRow = typeof schema.memberships.$inferSelect;
export type MembershipStatus = (typeof schema.membershipStatusEnum.enumValues)[number];

export interface MembershipPlan {
  id: string;
  /** Entitlement grant owned by the membership, e.g. "membership/pro". */
  grant: string;
  /** orders.productSlug marker that routes webhook events to the lifecycle. */
  orderSlug: string;
  title: string;
  priceIdr: number;
}

/**
 * The all-access plan. Price is provisional — the go-to-market strategy
 * proposes ~Rp129k/month and pricing remains an open decision in the spec;
 * changing it here touches no schema or lifecycle logic.
 */
export const MEMBERSHIP_PLANS: Record<string, MembershipPlan> = {
  pro: {
    id: 'pro',
    grant: 'membership/pro',
    orderSlug: 'membership/pro',
    title: 'AIPEDIA Pro — All-Access Membership',
    priceIdr: 129000,
  },
};

export function getMembershipPlan(planId: string): MembershipPlan | null {
  return MEMBERSHIP_PLANS[planId] ?? null;
}

/** True when an orders.productSlug belongs to the recurring rail. */
export function isMembershipOrderSlug(slug: string): boolean {
  return slug.startsWith('membership/');
}

export function planIdFromOrderSlug(slug: string): string | null {
  if (!isMembershipOrderSlug(slug)) return null;
  const planId = slug.slice('membership/'.length);
  return MEMBERSHIP_PLANS[planId] ? planId : null;
}

/**
 * One period = one calendar month from `from`, clamped to the last valid day
 * (Jan 31 → Feb 28/29). Pure — exported for tests.
 */
export function nextPeriodEnd(from: Date): Date {
  const year = from.getUTCFullYear();
  const month = from.getUTCMonth() + 1; // 1..12 of the NEXT calendar month
  const targetYear = month > 11 ? year + 1 : year;
  const targetMonth = month % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      Math.min(from.getUTCDate(), daysInTargetMonth),
      from.getUTCHours(),
      from.getUTCMinutes(),
      from.getUTCSeconds(),
      from.getUTCMilliseconds(),
    ),
  );
}

export type SavedTokenType = 'credit_card' | 'gopay';
export interface SavedToken {
  token: string;
  tokenType: SavedTokenType;
}

/**
 * Pull the saved payment token out of a Midtrans notification or transaction
 * status payload. Pure — exported for tests. Handles both the `saved_tokens`
 * array (current Snap tokenization responses) and the legacy single-token
 * `saved_token_id` shape.
 */
export function extractSavedToken(payload: unknown): SavedToken | null {
  const p = payload as Record<string, unknown> | null;
  if (!p) return null;
  if (Array.isArray(p.saved_tokens)) {
    for (const entry of p.saved_tokens) {
      const e = entry as Record<string, unknown> | null;
      if (e && typeof e.token === 'string' && e.token) {
        return { token: e.token, tokenType: e.token_type === 'gopay' ? 'gopay' : 'credit_card' };
      }
    }
  }
  if (typeof p.saved_token_id === 'string' && p.saved_token_id) {
    return { token: p.saved_token_id, tokenType: 'credit_card' };
  }
  return null;
}

/** Midtrans wants "YYYY-MM-DDTHH:mm" in the merchant's local time. */
function toMidtransTimestamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  );
}

/**
 * Body for POST /v1/subscriptions (Midtrans Subscriptions API). Pure —
 * exported so tests can pin the exact payload sent to Midtrans.
 * Recurring payment types are card and GoPay tokenization only.
 */
export function buildSubscriptionPayload(
  plan: MembershipPlan,
  saved: SavedToken,
  startsAt: Date,
): Record<string, unknown> {
  return {
    name: plan.title,
    amount: plan.priceIdr,
    currency: 'IDR',
    payment_type: saved.tokenType,
    token: saved.token,
    schedule: {
      interval: 1,
      interval_type: 'month',
      starts_at: toMidtransTimestamp(startsAt),
      next_action_at: toMidtransTimestamp(nextPeriodEnd(startsAt)),
    },
    metadata: { plan: plan.id },
  };
}

/**
 * Insert or refresh one entitlement row. Idempotent on (userId, grant): an
 * existing row gets its expiry replaced rather than duplicated.
 */
export async function upsertEntitlement(
  db: MembershipDb,
  userId: string,
  grant: string,
  expiresAt: Date | null,
): Promise<void> {
  const existing = await db
    .select({ id: schema.entitlements.id })
    .from(schema.entitlements)
    .where(and(eq(schema.entitlements.userId, userId), eq(schema.entitlements.grant, grant)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(schema.entitlements)
      .set({ expiresAt })
      .where(eq(schema.entitlements.id, existing[0].id));
    return;
  }
  await db.insert(schema.entitlements).values({ userId, grant, expiresAt });
}

export async function getMembershipBySubscriptionId(
  db: MembershipDb,
  subscriptionId: string,
): Promise<MembershipRow | null> {
  const rows = await db
    .select()
    .from(schema.memberships)
    .where(eq(schema.memberships.midtransSubscriptionId, subscriptionId))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Most recent non-expired membership for a user, newest first. Used by the
 * subscribe (resubscribe guard) and cancel (find the plan) routes.
 */
export async function getLivableMembershipForUser(
  db: MembershipDb,
  userId: string,
): Promise<MembershipRow | null> {
  const rows = await db
    .select()
    .from(schema.memberships)
    .where(eq(schema.memberships.userId, userId))
    .orderBy(desc(schema.memberships.createdAt))
    .limit(1);
  const membership = rows[0];
  if (!membership || membership.status === 'expired') return null;
  return membership;
}

export interface ActivateMembershipArgs {
  userId: string;
  plan: MembershipPlan;
  /** Real Midtrans subscription id (live) or demo-sub-<orderId> (demo). */
  subscriptionId: string;
}

/**
 * First settlement: activate the membership row and grant
 * `membership/<plan>` with expiresAt = currentPeriodEnd. Idempotent — a
 * duplicate settlement for an already-activated subscription returns the
 * existing row without touching anything.
 */
export async function activateMembership(
  db: MembershipDb,
  args: ActivateMembershipArgs,
): Promise<{ created: boolean; membership: MembershipRow }> {
  const existing = await getMembershipBySubscriptionId(db, args.subscriptionId);
  if (existing) return { created: false, membership: existing };

  const currentPeriodEnd = nextPeriodEnd(new Date());
  const inserted = await db
    .insert(schema.memberships)
    .values({
      userId: args.userId,
      midtransSubscriptionId: args.subscriptionId,
      plan: args.plan.id,
      status: 'active',
      currentPeriodEnd,
    })
    .returning();
  const membership = inserted[0];
  await upsertEntitlement(db, args.userId, args.plan.grant, membership.currentPeriodEnd);
  return { created: true, membership };
}

/**
 * Renewal settlement: extend the period (and the grant's expiry) by one
 * month from whichever is later — now or the current period end. A successful
 * retry also revives a past-due membership to active.
 */
export async function renewMembership(
  db: MembershipDb,
  plan: MembershipPlan,
  membership: MembershipRow,
): Promise<MembershipRow> {
  const now = new Date();
  const base = membership.currentPeriodEnd.getTime() > now.getTime() ? membership.currentPeriodEnd : now;
  const newEnd = nextPeriodEnd(base);
  const updated = await db
    .update(schema.memberships)
    .set({ currentPeriodEnd: newEnd, status: 'active', updatedAt: now })
    .where(eq(schema.memberships.id, membership.id))
    .returning();
  await upsertEntitlement(db, membership.userId, plan.grant, newEnd);
  return updated[0];
}

/**
 * Failed recurring charge while the period has not ended: grants stay until
 * the period actually ends (fail-closed check does the gating). If the period
 * already ended, the row is simply expired.
 */
export async function markPastDue(db: MembershipDb, membership: MembershipRow): Promise<MembershipRow> {
  const now = new Date();
  const status: MembershipStatus =
    now.getTime() < membership.currentPeriodEnd.getTime() ? 'past_due' : 'expired';
  const updated = await db
    .update(schema.memberships)
    .set({ status, updatedAt: now })
    .where(eq(schema.memberships.id, membership.id))
    .returning();
  return updated[0];
}

/**
 * Member-initiated cancel (Midtrans disable) or a disable/expire event from
 * Midtrans: access runs until currentPeriodEnd, then the D3 fail-closed
 * expiry check lapses the grants. No cron, no revoke-at-cancel.
 */
export async function markCancelling(db: MembershipDb, membership: MembershipRow): Promise<MembershipRow> {
  const now = new Date();
  if (membership.status === 'cancelling' || membership.status === 'expired') {
    return membership; // already on its way out — idempotent
  }
  const updated = await db
    .update(schema.memberships)
    .set({ status: 'cancelling', canceledAt: membership.canceledAt ?? now, updatedAt: now })
    .where(eq(schema.memberships.id, membership.id))
    .returning();
  return updated[0];
}
