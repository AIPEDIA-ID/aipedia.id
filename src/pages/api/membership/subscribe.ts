import type { APIRoute } from 'astro';
import { db, schema } from '../../../../db';
import { validateSession } from '../../../lib/auth';
import {
  MEMBERSHIP_PLANS,
  getLivableMembershipForUser,
  nextPeriodEnd,
  upsertEntitlement,
} from '../../../lib/membership';

export const prerender = false;

/**
 * POST /api/membership/subscribe — start a recurring all-access membership.
 *
 * Recurring methods are card + GoPay tokenization only (Midtrans Subscription
 * API constraint; QRIS/VA stay one-shot on Rail A). Live mode creates a Snap
 * first-payment transaction with tokenization enabled; the webhook creates
 * the Midtrans subscription once that settlement arrives. Demo mode (no
 * MIDTRANS_SERVER_KEY) activates the membership immediately for local dev.
 */
export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const auth = await validateSession(cookies);
    if (!auth.user) {
      return new Response(
        JSON.stringify({ error: 'Sign in with Google before subscribing' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const body = await request.json().catch(() => null);
    const planId = typeof body?.plan === 'string' && body.plan ? body.plan : 'pro';
    const plan = MEMBERSHIP_PLANS[planId];
    if (!plan) {
      return new Response(JSON.stringify({ error: `Unknown membership plan: ${planId}` }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!db) {
      return new Response(JSON.stringify({ error: 'Database unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Resubscribe guard: a live (active/past-due) or winding-down membership
    // must run out first; resubscribe re-tokenizes on a fresh subscription.
    const livable = await getLivableMembershipForUser(db, auth.user.id);
    if (livable) {
      return new Response(
        JSON.stringify({
          error: 'Membership already active — cancel it or wait for the period to end',
          membership: {
            plan: livable.plan,
            status: livable.status,
            currentPeriodEnd: livable.currentPeriodEnd.toISOString(),
          },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    const user = auth.user;

    // 1. Demo / Sandbox Fallback Mode (No Server Key Configured)
    if (!serverKey) {
      const currentPeriodEnd = nextPeriodEnd(new Date());

      await db.insert(schema.orders).values({
        id: orderId,
        userId: user.id,
        customerEmail: user.email,
        customerName: user.name,
        productSlug: plan.orderSlug,
        amount: plan.priceIdr,
        status: 'paid',
        snapToken: 'mock_snap_token',
      });

      await db.insert(schema.memberships).values({
        userId: user.id,
        midtransSubscriptionId: `demo-sub-${orderId}`,
        plan: plan.id,
        status: 'active',
        currentPeriodEnd,
      });
      await upsertEntitlement(db, user.id, plan.grant, currentPeriodEnd);

      const redirectTarget = `/payment/success?status=paid&order=${orderId}&subscription=${encodeURIComponent(plan.orderSlug)}`;
      return new Response(
        JSON.stringify({
          success: true,
          demoMode: true,
          plan: plan.id,
          orderId,
          membership: { status: 'active', currentPeriodEnd: currentPeriodEnd.toISOString() },
          redirectUrl: redirectTarget,
          mockRedirect: redirectTarget,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // 2. Live Midtrans Mode — Snap first payment with tokenization enabled.
    const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';
    const snapApiUrl = isProduction
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    const authHeader = 'Basic ' + Buffer.from(serverKey + ':').toString('base64');
    const snapPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: plan.priceIdr,
      },
      item_details: [
        {
          id: plan.orderSlug,
          price: plan.priceIdr,
          quantity: 1,
          name: plan.title.substring(0, 50),
        },
      ],
      customer_details: {
        first_name: user.name,
        email: user.email,
      },
      // Recurring methods only: the saved credential must be usable by the
      // Subscription API (card + GoPay tokenization).
      enabled_payments: ['credit_card', 'gopay'],
      credit_card: { save_token: true },
      metadata: { membership_plan: plan.id },
    };

    const midtransRes = await fetch(snapApiUrl, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(snapPayload),
    });

    if (!midtransRes.ok) {
      const errBody = await midtransRes.text();
      console.error('[Membership Subscribe] Snap API Error:', errBody);
      return new Response(
        JSON.stringify({ error: 'Failed to create membership payment with Midtrans' }),
        { status: 502, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const snapData = await midtransRes.json();

    await db.insert(schema.orders).values({
      id: orderId,
      userId: user.id,
      customerEmail: user.email,
      customerName: user.name,
      productSlug: plan.orderSlug,
      amount: plan.priceIdr,
      status: 'pending',
      snapToken: snapData.token,
    });

    return new Response(
      JSON.stringify({
        success: true,
        demoMode: false,
        plan: plan.id,
        orderId,
        token: snapData.token,
        redirectUrl: snapData.redirect_url,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('[Membership Subscribe] Error:', err);
    return new Response(JSON.stringify({ error: 'Internal subscribe error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
