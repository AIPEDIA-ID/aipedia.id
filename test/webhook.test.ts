import { describe, it, expect, vi, beforeEach, afterEach, beforeAll, afterAll } from "vitest";
import { POST as webhookHandler } from "../src/pages/api/webhook/midtrans";
import { randomUUID } from "node:crypto";
import crypto from "node:crypto";
import { resetFakeDbState } from "./helpers/fake-db";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../db/schema";
import { canAccess } from "../src/lib/access";
import { nextPeriodEnd, type MembershipDb } from "../src/lib/membership";

const dbState = vi.hoisted(() => ({
  users: [] as Record<string, unknown>[],
  orders: [] as Record<string, unknown>[],
  entitlements: [] as Record<string, unknown>[],
  sessions: [] as Record<string, unknown>[],
  otherInserts: [] as { table: string; values: Record<string, unknown> }[],
}));

// The webhook runs against the fake db so grant expansion can be asserted.
vi.mock("../db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db")>();
  const { createFakeDb } = await import("./helpers/fake-db");
  return { ...actual, db: createFakeDb(actual.schema, dbState) };
});

function computeMidtransSignature(orderId: string, statusCode: string, grossAmount: string, serverKey: string): string {
  const payload = `${orderId}${statusCode}${grossAmount}${serverKey}`;
  return crypto.createHash("sha512").update(payload).digest("hex");
}

describe("POST /api/webhook/midtrans", () => {
  const originalEnv = process.env;
  const mockServerKey = "SB-Mid-server-webhook-test-key";

  beforeEach(() => {
    vi.resetAllMocks();
    resetFakeDbState(dbState);
    process.env = { ...originalEnv };
    process.env.MIDTRANS_SERVER_KEY = mockServerKey;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("returns 400 when payload is missing required fields", async () => {
    const req = new Request("http://localhost:4321/api/webhook/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: "ORD-123" }), // missing status_code, gross_amount
    });

    const res = await webhookHandler({ request: req } as any);
    expect(res.status).toBe(400);

    const data = await res.json();
    expect(data.error).toMatch(/Invalid Midtrans notification payload/i);
  });

  it("returns 403 when signature key verification fails", async () => {
    const req = new Request("http://localhost:4321/api/webhook/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: "ORD-1730000000",
        status_code: "200",
        gross_amount: "86000.00",
        signature_key: "invalid-signature-hash",
        transaction_status: "settlement",
      }),
    });

    const res = await webhookHandler({ request: req } as any);
    expect(res.status).toBe(403);

    const data = await res.json();
    expect(data.error).toMatch(/Signature verification failed/i);
  });

  it("rejects subscription events with an invalid signature too", async () => {
    const req = new Request("http://localhost:4321/api/webhook/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: "SUB-CHARGE-1",
        status_code: "200",
        gross_amount: "129000.00",
        signature_key: "invalid-signature-hash",
        transaction_status: "settlement",
        subscription_id: "sub-some-thing",
      }),
    });

    const res = await webhookHandler({ request: req } as any);
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toMatch(/Signature verification failed/i);
  });

  it("processes 'settlement' notification as paid (200 OK)", async () => {
    const orderId = "ORD-TEST-SETTLEMENT-123";
    const statusCode = "200";
    const grossAmount = "86000.00";
    const validSignature = computeMidtransSignature(orderId, statusCode, grossAmount, mockServerKey);

    const req = new Request("http://localhost:4321/api/webhook/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: orderId,
        status_code: statusCode,
        gross_amount: grossAmount,
        signature_key: validSignature,
        transaction_status: "settlement",
        fraud_status: "accept",
      }),
    });

    const res = await webhookHandler({ request: req } as any);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(data.orderStatus).toBe("paid");
  });

  it("processes 'capture' with 'accept' fraud status as paid (200 OK)", async () => {
    const orderId = "ORD-TEST-CAPTURE-456";
    const statusCode = "200";
    const grossAmount = "199000.00";
    const validSignature = computeMidtransSignature(orderId, statusCode, grossAmount, mockServerKey);

    const req = new Request("http://localhost:4321/api/webhook/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: orderId,
        status_code: statusCode,
        gross_amount: grossAmount,
        signature_key: validSignature,
        transaction_status: "capture",
        fraud_status: "accept",
      }),
    });

    const res = await webhookHandler({ request: req } as any);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(data.orderStatus).toBe("paid");
  });

  it("maps pending, cancel, and expire statuses correctly", async () => {
    const testCases = [
      { transactionStatus: "pending", expectedStatus: "pending" },
      { transactionStatus: "cancel", expectedStatus: "cancel" },
      { transactionStatus: "expire", expectedStatus: "expire" },
      { transactionStatus: "deny", expectedStatus: "deny" },
    ];

    for (const { transactionStatus, expectedStatus } of testCases) {
      const orderId = `ORD-TEST-${transactionStatus.toUpperCase()}`;
      const statusCode = "201";
      const grossAmount = "128000.00";
      const validSignature = computeMidtransSignature(orderId, statusCode, grossAmount, mockServerKey);

      const req = new Request("http://localhost:4321/api/webhook/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          status_code: statusCode,
          gross_amount: grossAmount,
          signature_key: validSignature,
          transaction_status: transactionStatus,
        }),
      });

      const res = await webhookHandler({ request: req } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.orderStatus).toBe(expectedStatus);
    }
  });

  describe("grant expansion for catalog products", () => {
    it("expands a course order's includes into perpetual grants on settlement", async () => {
      const orderId = "ORD-COURSE-SETTLE-1";
      const statusCode = "200";
      const grossAmount = "299000.00";
      const validSignature = computeMidtransSignature(orderId, statusCode, grossAmount, mockServerKey);

      dbState.orders.push({
        id: orderId,
        userId: "u_course_buyer",
        customerEmail: "pemula@belajar.id",
        customerName: "Sari Pembelajar",
        productSlug: "course-ai-for-beginners",
        status: "pending",
      });

      const req = new Request("http://localhost:4321/api/webhook/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          status_code: statusCode,
          gross_amount: grossAmount,
          signature_key: validSignature,
          transaction_status: "settlement",
          fraud_status: "accept",
        }),
      });

      const res = await webhookHandler({ request: req } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.orderStatus).toBe("paid");

      // Product slug plus every includes path from the catalog entry
      const grants = dbState.entitlements.map((e) => e.grant);
      expect(grants).toEqual(
        expect.arrayContaining([
          "course-ai-for-beginners",
          "course/ai-for-beginners",
          "tutorial/how-to-use-prompt",
        ])
      );

      // One-time purchase grants are perpetual: no expiry attached.
      for (const row of dbState.entitlements) {
        expect(row.expiresAt).toBeUndefined();
        expect(row.userId).toBe("u_course_buyer");
      }
    });

    it("expands a prompt-pack order's includes into perpetual grants on settlement", async () => {
      const orderId = "ORD-PACK-SETTLE-1";
      const statusCode = "200";
      const grossAmount = "249000.00";
      const validSignature = computeMidtransSignature(orderId, statusCode, grossAmount, mockServerKey);

      dbState.orders.push({
        id: orderId,
        userId: "u_pack_buyer",
        customerEmail: "pro@marketing.id",
        productSlug: "custom-ai-marketing-pack",
        status: "pending",
      });

      const req = new Request("http://localhost:4321/api/webhook/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          status_code: statusCode,
          gross_amount: grossAmount,
          signature_key: validSignature,
          transaction_status: "settlement",
        }),
      });

      const res = await webhookHandler({ request: req } as any);
      expect(res.status).toBe(200);

      const grants = dbState.entitlements.map((e) => e.grant);
      expect(grants).toEqual(
        expect.arrayContaining([
          "custom-ai-marketing-pack",
          "prompts/custom-ai/ai-marketing-assistant",
          "tutorial/how-to-use-resource",
        ])
      );
      for (const row of dbState.entitlements) {
        expect(row.expiresAt).toBeUndefined();
      }
    });

    // NOTE: duplicate-settlement idempotency is not asserted here — the
    // entitlements table has no unique constraint on (user_id, grant) yet,
    // so a repeated settlement really would insert duplicate rows.
    // Pinning idempotency belongs to D5 (webhook subscription events),
    // which ships the constraint or dedupe guard.
  });
});

/**
 * Membership lifecycle tests (D5). These run against TEST_DATABASE_URL — a
 * disposable PostgreSQL database with the committed migrations applied (see
 * test/global-setup.ts) — and are skipped offline so the unit suite stays
 * green. vitest.config.ts maps TEST_DATABASE_URL onto DATABASE_URL before any
 * module evaluates, so the webhook handler sees a real db handle.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb("membership lifecycle via webhook (database-backed)", () => {
  let client: postgres.Sql;
  let db: MembershipDb;
  // Shadows the file-level static import: this suite runs the webhook
  // against the REAL database (TEST_DATABASE_URL), so it re-imports the
  // handler with the fake-db ../db mock removed.
  let webhookHandler: (ctx: any) => Promise<Response>;

  const serverKey = "SB-Mid-server-webhook-test-key";

  beforeEach(() => {
    vi.resetAllMocks();
    process.env = { ...process.env, TEST_DATABASE_URL };
    delete process.env.MIDTRANS_SERVER_KEY; // demo mode by default in this suite
  });

  afterEach(() => {
    process.env = { ...process.env, MIDTRANS_SERVER_KEY: serverKey };
    vi.restoreAllMocks();
  });

  beforeAll(async () => {
    client = postgres(TEST_DATABASE_URL!, { max: 1 });
    db = drizzle(client, { schema });
    vi.resetModules();
    vi.doUnmock("../db");
    ({ POST: webhookHandler } = await import("../src/pages/api/webhook/midtrans"));
  });

  afterAll(async () => {
    await client.end();
  });

  async function seedMembershipOrder(email: string) {
    const userId = `u_${randomUUID().slice(0, 8)}`;
    await db
      .insert(schema.users)
      .values({ id: userId, email, name: "Member Test" });
    const orderId = `ORD-${randomUUID().slice(0, 8)}`;
    await db.insert(schema.orders).values({
      id: orderId,
      userId,
      customerEmail: email,
      customerName: "Member Test",
      productSlug: "membership/pro",
      amount: 129000,
      status: "pending",
    });
    return { userId, orderId, email };
  }

  function signedPayload(orderId: string, extra: Record<string, unknown> = {}, key = "") {
    const statusCode = "200";
    const grossAmount = "129000.00";
    return {
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      signature_key: key
        ? computeMidtransSignature(orderId, statusCode, grossAmount, key)
        : computeMidtransSignature(orderId, statusCode, grossAmount, "no-verification-in-demo"),
      transaction_status: "settlement",
      fraud_status: "accept",
      ...extra,
    };
  }

  async function postWebhook(payload: Record<string, unknown>) {
    const req = new Request("http://localhost:4321/api/webhook/midtrans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return webhookHandler({ request: req } as any);
  }

  async function getMembership(subscriptionId: string) {
    const rows = await db
      .select()
      .from(schema.memberships)
      .where(eq(schema.memberships.midtransSubscriptionId, subscriptionId));
    return rows[0] ?? null;
  }

  async function getGrant(userId: string) {
    const rows = await db
      .select()
      .from(schema.entitlements)
      .where(and(eq(schema.entitlements.userId, userId), eq(schema.entitlements.grant, "membership/pro")));
    return rows[0] ?? null;
  }

  it("first settlement activates the membership and inserts membership/pro with expiresAt = currentPeriodEnd", async () => {
    const { userId, orderId, email } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);

    const res = await postWebhook(signedPayload(orderId));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.orderStatus).toBe("paid");

    const membership = await getMembership(`demo-sub-${orderId}`);
    expect(membership).not.toBeNull();
    expect(membership!.status).toBe("active");
    expect(membership!.userId).toBe(userId);
    // currentPeriodEnd ≈ one calendar month out
    const expectedEnd = nextPeriodEnd(new Date());
    expect(Math.abs(membership!.currentPeriodEnd.getTime() - expectedEnd.getTime())).toBeLessThan(60_000);

    const grant = await getGrant(userId);
    expect(grant).not.toBeNull();
    expect(grant!.expiresAt).not.toBeNull();
    expect(grant!.expiresAt!.getTime()).toBe(membership!.currentPeriodEnd.getTime());

    const order = (await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)))[0];
    expect(order.status).toBe("paid");

    // No perpetual grant leaked from the order path — membership grants expire.
    expect(await db
      .select()
      .from(schema.entitlements)
      .where(and(eq(schema.entitlements.userId, userId), eq(schema.entitlements.grant, "membership/pro")))).toHaveLength(1);

    expect(email).toBeTruthy(); // user resolved via the seeded row
  });

  it("renewal settlement extends currentPeriodEnd and the grant's expiresAt", async () => {
    const { userId, orderId } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);
    await postWebhook(signedPayload(orderId));
    const before = (await getMembership(`demo-sub-${orderId}`))!;

    const renewalOrderId = `RENEW-${randomUUID().slice(0, 8)}`;
    const res = await postWebhook(
      signedPayload(renewalOrderId, { subscription_id: `demo-sub-${orderId}` }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.orderStatus).toBe("paid");

    const after = (await getMembership(`demo-sub-${orderId}`))!;
    expect(after.status).toBe("active");
    expect(after.currentPeriodEnd.getTime()).toBeGreaterThan(before.currentPeriodEnd.getTime());
    // A renewal buys the next month: it extends from the current period end,
    // not from now (paying early must not shortchange the member).
    const expectedEnd = nextPeriodEnd(before.currentPeriodEnd);
    expect(Math.abs(after.currentPeriodEnd.getTime() - expectedEnd.getTime())).toBeLessThan(60_000);

    const grant = (await getGrant(userId))!;
    expect(grant.expiresAt!.getTime()).toBe(after.currentPeriodEnd.getTime());
  });

  it("duplicate renewal webhook events are idempotent", async () => {
    const { userId, orderId } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);
    await postWebhook(signedPayload(orderId));

    const renewalOrderId = `RENEW-${randomUUID().slice(0, 8)}`;
    const payload = signedPayload(renewalOrderId, { subscription_id: `demo-sub-${orderId}` });

    await postWebhook(payload);
    const afterFirst = (await getMembership(`demo-sub-${orderId}`))!;
    const grantAfterFirst = (await getGrant(userId))!;

    const res = await postWebhook(payload); // duplicate delivery
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.idempotent).toBe(true);

    const afterSecond = (await getMembership(`demo-sub-${orderId}`))!;
    expect(afterSecond.currentPeriodEnd.getTime()).toBe(afterFirst.currentPeriodEnd.getTime());
    const grantAfterSecond = (await getGrant(userId))!;
    expect(grantAfterSecond.expiresAt!.getTime()).toBe(grantAfterFirst.expiresAt!.getTime());

    expect(await db
      .select()
      .from(schema.memberships)
      .where(eq(schema.memberships.midtransSubscriptionId, `demo-sub-${orderId}`))).toHaveLength(1);
  });

  it("failed recurring charge while the period has not ended → past_due, access intact", async () => {
    const { userId, orderId } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);
    await postWebhook(signedPayload(orderId));
    const before = (await getMembership(`demo-sub-${orderId}`))!;

    const res = await postWebhook(
      signedPayload(`FAIL-${randomUUID().slice(0, 8)}`, {
        subscription_id: `demo-sub-${orderId}`,
        transaction_status: "deny",
      }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.orderStatus).toBe("past_due");

    const after = (await getMembership(`demo-sub-${orderId}`))!;
    expect(after.status).toBe("past_due");
    expect(after.currentPeriodEnd.getTime()).toBe(before.currentPeriodEnd.getTime());

    // Access intact: the grant still expires at period end, in the future.
    const grant = (await getGrant(userId))!;
    expect(grant.expiresAt!.getTime()).toBeGreaterThan(Date.now());
    expect(
      canAccess(
        { id: "prompts/llm-prompt/bisnis-umkm", access_level: "pro" },
        [{ grant: "membership/pro", expiresAt: grant.expiresAt }],
      ),
    ).toBe(true);
  });

  it("disable/expire event → cancelling, grants lapse at period end (fail-closed, no cron)", async () => {
    const { userId, orderId } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);
    await postWebhook(signedPayload(orderId));

    const res = await postWebhook(
      signedPayload(`DIS-${randomUUID().slice(0, 8)}`, {
        subscription_id: `demo-sub-${orderId}`,
        transaction_status: "expire",
      }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.orderStatus).toBe("cancelling");

    const membership = (await getMembership(`demo-sub-${orderId}`))!;
    expect(membership.status).toBe("cancelling");
    expect(membership.canceledAt).not.toBeNull();

    // Grants are not revoked at cancel time — access runs to period end.
    const grant = (await getGrant(userId))!;
    expect(grant.expiresAt!.getTime()).toBe(membership.currentPeriodEnd.getTime());
    expect(grant.expiresAt!.getTime()).toBeGreaterThan(Date.now());
    expect(
      canAccess(
        { id: "prompts/llm-prompt/bisnis-umkm", access_level: "pro" },
        [{ grant: "membership/pro", expiresAt: grant.expiresAt }],
      ),
    ).toBe(true);

    // After the period ends the same grant fails closed — no cron needed.
    expect(
      canAccess(
        { id: "prompts/llm-prompt/bisnis-umkm", access_level: "pro" },
        [{ grant: "membership/pro", expiresAt: grant.expiresAt }],
        new Date(membership.currentPeriodEnd.getTime() + 60_000),
      ),
    ).toBe(false);
  });

  it("unknown subscription id is acknowledged without error", async () => {
    const res = await postWebhook(
      signedPayload(`GHOST-${randomUUID().slice(0, 8)}`, { subscription_id: `sub-does-not-exist` }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.orderStatus).toBe("unknown_subscription");
  });

  it("live mode: first settlement creates the Midtrans subscription from the saved token", async () => {
    process.env.MIDTRANS_SERVER_KEY = serverKey;
    const subId = `sub-${randomUUID().slice(0, 8)}`;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: subId }),
    } as any);

    const { userId, orderId } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);
    const res = await postWebhook(
      signedPayload(orderId, {
        saved_tokens: [{ token: "saved-card-token-abc", token_type: "credit_card" }],
      }, serverKey),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.orderStatus).toBe("paid");

    // Subscription creation payload
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe("https://api.sandbox.midtrans.com/v1/subscriptions");
    expect(options?.headers).toHaveProperty("Authorization");
    const sentBody = JSON.parse(options?.body as string);
    expect(sentBody.amount).toBe(129000);
    expect(sentBody.currency).toBe("IDR");
    expect(sentBody.payment_type).toBe("credit_card");
    expect(sentBody.token).toBe("saved-card-token-abc");
    expect(sentBody.schedule.interval).toBe(1);
    expect(sentBody.schedule.interval_type).toBe("month");

    const membership = await getMembership(subId);
    expect(membership).not.toBeNull();
    expect(membership!.status).toBe("active");
    expect(membership!.userId).toBe(userId);
    const grant = (await getGrant(userId))!;
    expect(grant.expiresAt!.getTime()).toBe(membership!.currentPeriodEnd.getTime());
  });

  it("live mode: missing saved token on settlement → 502 so Midtrans retries", async () => {
    process.env.MIDTRANS_SERVER_KEY = serverKey;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    } as any); // status fallback also fails

    const { orderId } = await seedMembershipOrder(`mem-${randomUUID().slice(0, 8)}@aipedia.id`);
    const res = await postWebhook(signedPayload(orderId, {}, serverKey));
    expect(res.status).toBe(502);
    expect(fetchSpy).toHaveBeenCalled();
  });
});
