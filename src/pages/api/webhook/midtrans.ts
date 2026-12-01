import type { APIRoute } from 'astro';
import { db, schema } from '../../../../db';
import { eq } from 'drizzle-orm';
import crypto from 'node:crypto';
import { getCatalog } from '../../../lib/data';
import { assistants } from '../../../data/assistants';
import {
  activateMembership,
  buildSubscriptionPayload,
  extractSavedToken,
  getMembershipBySubscriptionId,
  getMembershipPlan,
  isMembershipOrderSlug,
  markCancelling,
  markPastDue,
  planIdFromOrderSlug,
  renewMembership,
  type MembershipRow,
} from '../../../lib/membership';

export const prerender = false;

function midtransApiBase(): string {
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';
  return isProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
}

/**
 * POST /api/webhook/midtrans — the single verified entry point for Midtrans
 * payment notifications. Signature verification (SHA-512), idempotent grant
 * inserts, and email-based user resolution are unchanged; the membership
 * lifecycle translates Midtrans events into entitlement rows here.
 */
export const POST: APIRoute = async ({ request }) => {
  try {
    const payload = await request.json().catch(() => null);
    if (!payload || !payload.order_id || !payload.status_code || !payload.gross_amount) {
      return new Response(JSON.stringify({ error: 'Invalid Midtrans notification payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY || '';

    // 1. Verify Midtrans SHA512 Signature
    if (serverKey && payload.signature_key) {
      const signaturePayload = `${payload.order_id}${payload.status_code}${payload.gross_amount}${serverKey}`;
      const expectedSignature = crypto.createHash('sha512').update(signaturePayload).digest('hex');

      if (payload.signature_key !== expectedSignature) {
        console.error('[Midtrans Webhook] Invalid signature key');
        return new Response(JSON.stringify({ error: 'Signature verification failed' }), { status: 403 });
      }
    }

    const orderId = payload.order_id;
    const transactionStatus = payload.transaction_status;
    const fraudStatus = payload.fraud_status;

    let orderStatus = 'pending';
    const isPaid =
      transactionStatus === 'settlement' ||
      (transactionStatus === 'capture' && fraudStatus === 'accept');

    if (isPaid) {
      orderStatus = 'paid';
    } else if (['cancel', 'deny', 'expire'].includes(transactionStatus)) {
      orderStatus = transactionStatus;
    }

    // 2. Subscription events (recurring charges on an existing membership)
    if (db && typeof payload.subscription_id === 'string' && payload.subscription_id) {
      return await handleSubscriptionEvent(payload, isPaid, orderStatus);
    }

    // 3. Update Order and Grant Entitlements
    if (db) {
      const existingOrders = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .limit(1);

      if (existingOrders.length > 0) {
        const order = existingOrders[0];

        await db
          .update(schema.orders)
          .set({
            status: orderStatus,
            updatedAt: new Date(),
          })
          .where(eq(schema.orders.id, orderId));

        // If paid, ensure user exists and grant entitlements
        if (isPaid) {
          let targetUserId = order.userId;

          // If no userId on order, try matching by customerEmail
          if (!targetUserId && order.customerEmail) {
            const userMatch = await db
              .select()
              .from(schema.users)
              .where(eq(schema.users.email, order.customerEmail))
              .limit(1);

            if (userMatch.length > 0) {
              targetUserId = userMatch[0].id;
            } else {
              // Auto-create user for customer
              targetUserId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
              await db.insert(schema.users).values({
                id: targetUserId,
                email: order.customerEmail,
                name: order.customerName || order.customerEmail.split('@')[0],
                image: null,
              });
            }

            // Link back to order
            await db
              .update(schema.orders)
              .set({ userId: targetUserId })
              .where(eq(schema.orders.id, orderId));
          }

          if (targetUserId) {
            // Recurring rail: first settlement tokenizes and activates the
            // membership instead of inserting perpetual grants.
            if (isMembershipOrderSlug(order.productSlug)) {
              return await handleMembershipActivation(payload, order, targetUserId, serverKey);
            }

            // One-time rail: determine all grants for this product/specialist
            const grantsToApply = new Set<string>();
            grantsToApply.add(order.productSlug);

            // If it's a catalog product or bundle
            const { products, bundles } = await getCatalog();
            const catalogItem = [...products, ...bundles].find((item) => item.slug === order.productSlug);
            if (catalogItem?.includes) {
              catalogItem.includes.forEach((inc) => grantsToApply.add(inc));
            }

            // If it's an AI Specialist
            const cleanSpecialistId = order.productSlug.replace(/^spesialis-/, '');
            const assistant = assistants.find((a) => a.id === cleanSpecialistId || a.id === order.productSlug);
            if (assistant) {
              grantsToApply.add(`custom-ai/${assistant.id}`);
              grantsToApply.add(`skills/${assistant.id}`);
              grantsToApply.add(assistant.id);
            }

            // Insert each grant
            for (const grant of grantsToApply) {
              await db
                .insert(schema.entitlements)
                .values({
                  userId: targetUserId,
                  grant,
                })
                .catch(() => {}); // catch duplicate inserts gracefully
            }

            console.log(
              `[Midtrans Webhook] Successfully granted [${Array.from(grantsToApply).join(', ')}] to user ${targetUserId}`
            );
          }
        }
      }
    }

    return new Response(JSON.stringify({ status: 'ok', orderStatus }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Midtrans Webhook] Error processing notification:', error);
    return new Response(JSON.stringify({ error: 'Internal webhook error' }), { status: 500 });
  }
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * First settlement of a membership order: create the Midtrans subscription
 * from the saved payment token (live mode) and activate the membership row +
 * `membership/<plan>` grant. Demo mode (no server key) activates immediately.
 *
 * On subscription-creation failure the response is 502 so Midtrans retries —
 * activation stays incomplete until a settlement we can process arrives.
 */
async function handleMembershipActivation(
  payload: Record<string, any>,
  order: typeof schema.orders.$inferSelect,
  userId: string,
  serverKey: string,
): Promise<Response> {
  if (!db) return json({ status: 'ok', orderStatus: 'paid' });

  const plan = getMembershipPlan(planIdFromOrderSlug(order.productSlug) ?? '');
  if (!plan) {
    // Unknown plan slug: keep the ledger consistent, grant nothing (fail closed).
    console.error(`[Midtrans Webhook] Unknown membership plan on order ${order.id}`);
    return json({ status: 'ok', orderStatus: 'paid' });
  }

  let subscriptionId: string | null = null;

  if (!serverKey) {
    // Demo mode: no Midtrans — a deterministic pseudo subscription id keeps
    // the lifecycle (renewal, cancel, expiry) exercised end-to-end locally.
    subscriptionId = `demo-sub-${order.id}`;
  } else {
    const saved = extractSavedToken(payload) ?? (await fetchSavedTokenFromStatus(order.id, serverKey));
    if (!saved) {
      console.error(
        `[Midtrans Webhook] No saved payment token on settled membership order ${order.id}`
      );
      return json({ error: 'Missing saved payment token for subscription creation' }, 502);
    }

    // Contract note: Midtrans Subscriptions API supports card and GoPay
    // tokenization only (spec constraint). Payload shape per Midtrans docs —
    // verify against the sandbox before merchant activation.
    const subRes = await fetch(`${midtransApiBase()}/v1/subscriptions`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(serverKey + ':').toString('base64'),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(buildSubscriptionPayload(plan, saved, new Date())),
    });

    if (!subRes.ok) {
      const errBody = await subRes.text();
      console.error('[Midtrans Webhook] Subscription creation failed:', errBody);
      return json({ error: 'Failed to create Midtrans subscription' }, 502);
    }

    const subData = await subRes.json();
    subscriptionId = subData.id ?? subData.subscription_id ?? null;
    if (!subscriptionId) {
      console.error('[Midtrans Webhook] Subscription response missing id');
      return json({ error: 'Midtrans subscription response missing id' }, 502);
    }
  }

  const { created, membership } = await activateMembership(db, {
    userId,
    plan,
    subscriptionId,
  });

  console.log(
    `[Midtrans Webhook] Membership ${plan.id} ${created ? 'activated' : 'already active'} for user ${userId} (subscription ${subscriptionId})`
  );

  return json({ status: 'ok', orderStatus: 'paid', membership: membershipStatusView(membership) });
}

/**
 * Fallback: some tokenization flows report the saved token only on the
 * transaction status API, not in the notification body.
 */
async function fetchSavedTokenFromStatus(
  orderId: string,
  serverKey: string,
) {
  try {
    const statusRes = await fetch(`${midtransApiBase()}/v2/${encodeURIComponent(orderId)}/status`, {
      method: 'GET',
      headers: {
        Authorization: 'Basic ' + Buffer.from(serverKey + ':').toString('base64'),
        Accept: 'application/json',
      },
    });
    if (!statusRes.ok) return null;
    return extractSavedToken(await statusRes.json());
  } catch (err) {
    console.error('[Midtrans Webhook] Failed to fetch transaction status:', err);
    return null;
  }
}

/**
 * Recurring charges on an existing membership: Midtrans notifications carry
 * `subscription_id`. The orders table doubles as the processed-events ledger:
 * a settlement whose order_id was already recorded as paid is a duplicate
 * delivery and is acknowledged without extending anything.
 */
async function handleSubscriptionEvent(
  payload: Record<string, any>,
  isPaid: boolean,
  orderStatus: string,
): Promise<Response> {
  if (!db) return json({ status: 'ok', orderStatus });

  const membership = await getMembershipBySubscriptionId(db, payload.subscription_id);
  if (!membership) {
    // Not ours / not yet activated — the initial settlement activates via the
    // order path above. Acknowledge so Midtrans stops retrying.
    console.log(`[Midtrans Webhook] Unknown subscription ${payload.subscription_id}`);
    return json({ status: 'ok', orderStatus: 'unknown_subscription' });
  }

  if (isPaid) {
    const plan = getMembershipPlan(membership.plan);
    if (!plan) {
      console.error(`[Midtrans Webhook] Unknown membership plan ${membership.plan}`);
      return json({ status: 'ok', orderStatus: 'unknown_subscription' });
    }

    const existingLedger = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, payload.order_id))
      .limit(1);
    if (existingLedger.length > 0 && existingLedger[0].status === 'paid') {
      // Duplicate delivery of an already-applied renewal — idempotent ack.
      return json({ status: 'ok', orderStatus: 'paid', idempotent: true });
    }

    if (existingLedger.length === 0) {
      await db.insert(schema.orders).values({
        id: payload.order_id,
        userId: membership.userId,
        customerEmail: null,
        customerName: null,
        productSlug: plan.orderSlug,
        amount: plan.priceIdr,
        status: 'paid',
        snapToken: null,
      });
    } else {
      await db
        .update(schema.orders)
        .set({ status: 'paid', updatedAt: new Date() })
        .where(eq(schema.orders.id, payload.order_id));
    }

    const renewed = await renewMembership(db, plan, membership);
    console.log(
      `[Midtrans Webhook] Membership ${membership.plan} renewed for user ${membership.userId} until ${renewed.currentPeriodEnd.toISOString()}`
    );
    return json({ status: 'ok', orderStatus: 'paid', membership: membershipStatusView(renewed) });
  }

  if (['deny', 'failed'].includes(payload.transaction_status)) {
    const updated = await markPastDue(db, membership);
    console.log(
      `[Midtrans Webhook] Membership ${membership.plan} for user ${membership.userId} is ${updated.status} (failed charge; access intact until currentPeriodEnd)`
    );
    return json({ status: 'ok', orderStatus: updated.status, membership: membershipStatusView(updated) });
  }

  if (['cancel', 'expire'].includes(payload.transaction_status)) {
    const updated = await markCancelling(db, membership);
    console.log(
      `[Midtrans Webhook] Membership ${membership.plan} for user ${membership.userId} is ${updated.status} (disable/expire; access runs until currentPeriodEnd)`
    );
    return json({ status: 'ok', orderStatus: updated.status, membership: membershipStatusView(updated) });
  }

  return json({ status: 'ok', orderStatus });
}

function membershipStatusView(membership: MembershipRow) {
  return {
    plan: membership.plan,
    status: membership.status,
    currentPeriodEnd: membership.currentPeriodEnd.toISOString(),
  };
}
