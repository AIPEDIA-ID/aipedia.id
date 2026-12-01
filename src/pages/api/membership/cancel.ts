import type { APIRoute } from 'astro';
import { db, schema } from '../../../../db';
import { validateSession } from '../../../lib/auth';
import { getLivableMembershipForUser, markCancelling } from '../../../lib/membership';
import { eq } from 'drizzle-orm';

export const prerender = false;

/**
 * POST /api/membership/cancel — member-initiated cancellation (self-service;
 * support never needs to be in the loop).
 *
 * Calls Midtrans `disable` (POST /v1/subscriptions/{id}/disable) in live mode
 * and flips the row to `cancelling`. Access intentionally keeps running until
 * currentPeriodEnd — the D3 fail-closed expiry check lapses the grants; there
 * is no revoke-at-cancel and no cron. Resubscribing before the period ends is
 * a Midtrans `enable`; after expiry, subscribe re-tokenizes from scratch.
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const auth = await validateSession(cookies);
    if (!auth.user) {
      return new Response(
        JSON.stringify({ error: 'Sign in with Google to manage your membership' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (!db) {
      return new Response(JSON.stringify({ error: 'Database unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const membership = await getLivableMembershipForUser(db, auth.user.id);
    if (!membership) {
      return new Response(JSON.stringify({ error: 'No active membership to cancel' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (serverKey && !membership.midtransSubscriptionId.startsWith('demo-sub-')) {
      const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';
      const baseUrl = isProduction
        ? 'https://api.midtrans.com'
        : 'https://api.sandbox.midtrans.com';

      const disableRes = await fetch(
        `${baseUrl}/v1/subscriptions/${encodeURIComponent(membership.midtransSubscriptionId)}/disable`,
        {
          method: 'POST',
          headers: {
            Authorization: 'Basic ' + Buffer.from(serverKey + ':').toString('base64'),
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: '{}',
        },
      );

      if (!disableRes.ok) {
        const errBody = await disableRes.text();
        console.error('[Membership Cancel] Midtrans disable failed:', errBody);
        return new Response(
          JSON.stringify({ error: 'Failed to disable subscription with Midtrans' }),
          { status: 502, headers: { 'Content-Type': 'application/json' } },
        );
      }
    }

    const updated = await markCancelling(db, membership);

    return new Response(
      JSON.stringify({
        success: true,
        status: updated.status,
        plan: updated.plan,
        currentPeriodEnd: updated.currentPeriodEnd.toISOString(),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('[Membership Cancel] Error:', err);
    return new Response(JSON.stringify({ error: 'Internal cancel error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

/**
 * POST /api/membership/resume — undo a cancel request before the period ends
 * (Midtrans `enable`). After currentPeriodEnd, resubscribe instead.
 */
export const PUT: APIRoute = async ({ cookies }) => {
  try {
    const auth = await validateSession(cookies);
    if (!auth.user) {
      return new Response(
        JSON.stringify({ error: 'Sign in with Google to manage your membership' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (!db) {
      return new Response(JSON.stringify({ error: 'Database unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const rows = await db
      .select()
      .from(schema.memberships)
      .where(eq(schema.memberships.userId, auth.user.id))
      .limit(20);
    const membership = rows
      .filter((m) => m.status === 'cancelling')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    if (!membership) {
      return new Response(JSON.stringify({ error: 'No cancelling membership to resume' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const now = new Date();
    if (now.getTime() >= membership.currentPeriodEnd.getTime()) {
      // The period already ended — the subscription is over. Resubscribe
      // re-tokenizes instead of resuming a dead schedule.
      return new Response(
        JSON.stringify({
          error: 'Membership period has ended — subscribe again to re-activate',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (serverKey && !membership.midtransSubscriptionId.startsWith('demo-sub-')) {
      const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';
      const baseUrl = isProduction
        ? 'https://api.midtrans.com'
        : 'https://api.sandbox.midtrans.com';

      const enableRes = await fetch(
        `${baseUrl}/v1/subscriptions/${encodeURIComponent(membership.midtransSubscriptionId)}/enable`,
        {
          method: 'POST',
          headers: {
            Authorization: 'Basic ' + Buffer.from(serverKey + ':').toString('base64'),
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: '{}',
        },
      );

      if (!enableRes.ok) {
        const errBody = await enableRes.text();
        console.error('[Membership Resume] Midtrans enable failed:', errBody);
        return new Response(
          JSON.stringify({ error: 'Failed to re-enable subscription with Midtrans' }),
          { status: 502, headers: { 'Content-Type': 'application/json' } },
        );
      }
    }

    const updated = await db
      .update(schema.memberships)
      .set({ status: 'active', canceledAt: null, updatedAt: now })
      .where(eq(schema.memberships.id, membership.id))
      .returning();

    return new Response(
      JSON.stringify({
        success: true,
        status: updated[0].status,
        plan: updated[0].plan,
        currentPeriodEnd: updated[0].currentPeriodEnd.toISOString(),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('[Membership Resume] Error:', err);
    return new Response(JSON.stringify({ error: 'Internal resume error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
