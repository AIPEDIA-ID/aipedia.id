import { describe, it, expect, vi, beforeEach, afterEach, beforeAll, afterAll } from "vitest";
import { POST as checkoutHandler } from "../src/pages/api/checkout";
import { POST as subscribeHandler } from "../src/pages/api/membership/subscribe";
import { POST as cancelHandler, PUT as resumeHandler } from "../src/pages/api/membership/cancel";
import { createFakeDb, resetFakeDbState } from "./helpers/fake-db";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../db/schema";
import { SESSION_COOKIE_NAME } from "../src/lib/auth";
import { type MembershipDb } from "../src/lib/membership";

const dbState = vi.hoisted(() => ({
  users: [] as Record<string, unknown>[],
  orders: [] as Record<string, unknown>[],
  entitlements: [] as Record<string, unknown>[],
  sessions: [] as Record<string, unknown>[],
  otherInserts: [] as { table: string; values: Record<string, unknown> }[],
}));

// Route handlers run against the fake db so grant expansion can be asserted.
vi.mock("../db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db")>();
  const { createFakeDb } = await import("./helpers/fake-db");
  return { ...actual, db: createFakeDb(actual.schema, dbState) };
});

function createMockCookies(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get: vi.fn((key: string) => (store.has(key) ? { value: store.get(key)! } : undefined)),
    set: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
    delete: vi.fn((key: string) => {
      store.delete(key);
    }),
    has: vi.fn((key: string) => store.has(key)),
  } as any;
}

describe("POST /api/checkout", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetAllMocks();
    resetFakeDbState(dbState);
    process.env = { ...originalEnv };
    delete process.env.MIDTRANS_SERVER_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("returns 400 if productSlug is missing", async () => {
    const cookies = createMockCookies();
    const req = new Request("http://localhost:4321/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com" }),
    });

    const res = await checkoutHandler({ request: req, cookies } as any);
    expect(res.status).toBe(400);

    const data = await res.json();
    expect(data.error).toMatch(/Missing productSlug/i);
  });

  it("returns 404 for non-existent product", async () => {
    const cookies = createMockCookies();
    const req = new Request("http://localhost:4321/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productSlug: "non-existent-product-12345" }),
    });

    const res = await checkoutHandler({ request: req, cookies } as any);
    expect(res.status).toBe(404);

    const data = await res.json();
    expect(data.error).toMatch(/Product not found/i);
  });

  describe("Demo / Sandbox Mode (No MIDTRANS_SERVER_KEY)", () => {
    it("handles checkout for an AI Specialist (e.g. Mita)", async () => {
      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productSlug: "mita", email: "buyer@business.id" }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.demoMode).toBe(true);
      expect(data.productTitle).toContain("Mita");
      expect(data.amount).toBe(86000);
      expect(data.redirectUrl).toContain("/payment/success?status=paid");
      expect(data.redirectUrl).toContain("slug=mita");
    });

    it("handles checkout for a catalog product (e.g. Starter Pack Prompt)", async () => {
      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productSlug: "starter-pack-prompt", email: "umkm@toko.id" }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.demoMode).toBe(true);
      expect(data.productTitle).toContain("Starter Pack Prompt");
      expect(data.amount).toBe(199000);
      expect(data.redirectUrl).toContain("slug=starter-pack-prompt");
    });

    it("handles checkout for All-Access Bundle via 'pro' alias", async () => {
      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productSlug: "pro", email: "pro@founder.id" }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.demoMode).toBe(true);
      expect(data.redirectUrl).toContain("slug=bundle-all-access");
    });

    it("resolves a course product from the catalog and grants perpetual entitlements", async () => {
      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: "course-ai-for-beginners",
          email: "pemula@belajar.id",
        }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.demoMode).toBe(true);
      expect(data.productTitle).toContain("Prompting untuk Pemula");
      expect(data.amount).toBe(299000);
      expect(data.redirectUrl).toContain("slug=course-ai-for-beginners");

      // Webhook-equivalent demo grant expansion: product slug + every includes path
      const grants = dbState.entitlements.map((e) => e.grant);
      expect(grants).toEqual(
        expect.arrayContaining([
          "course-ai-for-beginners",
          "course/ai-for-beginners",
          "tutorial/how-to-use-prompt",
        ])
      );
      // One-time purchase grants are perpetual: no expiry is attached.
      for (const row of dbState.entitlements) {
        expect(row.expiresAt).toBeUndefined();
      }
    });

    it("resolves a prompt-pack product from the catalog and grants perpetual entitlements", async () => {
      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: "custom-ai-marketing-pack",
          email: "pro@marketing.id",
        }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.demoMode).toBe(true);
      expect(data.amount).toBe(249000);
      expect(data.redirectUrl).toContain("slug=custom-ai-marketing-pack");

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

    it("carries access_level for the new catalog entries through the data facade", async () => {
      const { getCatalog } = await import("../src/lib/data");
      const { products } = await getCatalog();

      const course = products.find((p) => p.slug === "course-ai-for-beginners");
      const pack = products.find((p) => p.slug === "custom-ai-marketing-pack");
      expect(course?.access_level).toBe("starter");
      expect(pack?.access_level).toBe("pro");
    });
  });

  describe("Live Midtrans Mode (Mocked Snap Gateway)", () => {
    beforeEach(() => {
      process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-test-key-mock";
      process.env.MIDTRANS_IS_PRODUCTION = "false";
    });

    it("sends correct payload to Midtrans Snap and returns token", async () => {
      const mockSnapResponse = {
        token: "snap-token-mock-987654",
        redirect_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-mock-987654",
      };

      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => mockSnapResponse,
      } as any);

      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: "mita",
          email: "mita.buyer@client.id",
          name: "Budi Marketer",
        }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.token).toBe("snap-token-mock-987654");
      expect(data.redirectUrl).toBe(mockSnapResponse.redirect_url);

      // Verify Snap API fetch call
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, options] = fetchSpy.mock.calls[0];
      expect(url).toBe("https://app.sandbox.midtrans.com/snap/v1/transactions");
      expect(options?.headers).toHaveProperty("Authorization");

      const sentBody = JSON.parse(options?.body as string);
      expect(sentBody.transaction_details.gross_amount).toBe(86000);
      expect(sentBody.customer_details.email).toBe("mita.buyer@client.id");
      expect(sentBody.customer_details.first_name).toBe("Budi Marketer");
      expect(sentBody.item_details[0].id).toBe("mita");
    });

    it("creates a Snap transaction for a course product from the catalog", async () => {
      const mockSnapResponse = {
        token: "snap-token-course-123456",
        redirect_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-course-123456",
      };

      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => mockSnapResponse,
      } as any);

      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: "course-ai-for-beginners",
          email: "kursus@student.id",
          name: "Sari Pembelajar",
        }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.token).toBe("snap-token-course-123456");
      expect(data.redirectUrl).toBe(mockSnapResponse.redirect_url);

      const [url, options] = fetchSpy.mock.calls[0];
      expect(url).toBe("https://app.sandbox.midtrans.com/snap/v1/transactions");

      const sentBody = JSON.parse(options?.body as string);
      expect(sentBody.transaction_details.gross_amount).toBe(299000);
      expect(sentBody.item_details[0].id).toBe("course-ai-for-beginners");
      expect(sentBody.item_details[0].price).toBe(299000);
      expect(sentBody.customer_details.email).toBe("kursus@student.id");

      // Pending order recorded against the course product
      expect(dbState.orders).toHaveLength(1);
      expect(dbState.orders[0].productSlug).toBe("course-ai-for-beginners");
      expect(dbState.orders[0].status).toBe("pending");
    });

    it("handles Midtrans API failure gracefully (502)", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: false,
        text: async () => "Midtrans Sandbox Gateway Timeout",
      } as any);

      const cookies = createMockCookies();
      const req = new Request("http://localhost:4321/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productSlug: "mita", email: "test@example.com" }),
      });

      const res = await checkoutHandler({ request: req, cookies } as any);
      expect(res.status).toBe(502);

      const data = await res.json();
      expect(data.error).toMatch(/Failed to create payment transaction with Midtrans/i);
    });
  });
});

/**
 * Membership routes (D5): POST /api/membership/subscribe and
 * POST /api/membership/cancel (+ PUT resume). Pure validation tests run
 * offline; anything touching memberships runs against TEST_DATABASE_URL
 * (a disposable PostgreSQL database; see test/global-setup.ts) and is
 * skipped offline.
 */
describe("POST /api/membership/subscribe", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetAllMocks();
    process.env = { ...originalEnv };
    delete process.env.MIDTRANS_SERVER_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("returns 401 when there is no session", async () => {
    const cookies = createMockCookies();
    const req = new Request("http://localhost:4321/api/membership/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: "pro" }),
    });

    const res = await subscribeHandler({ request: req, cookies } as any);
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toMatch(/sign in with google/i);
  });

  it("returns 400 for an unknown plan", async () => {
    const cookies = createMockCookies({ [SESSION_COOKIE_NAME]: "mock_session_demo" });
    const req = new Request("http://localhost:4321/api/membership/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: "ultra-max" }),
    });

    const res = await subscribeHandler({ request: req, cookies } as any);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/Unknown membership plan/i);
  });
});

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb("membership routes against a test database", () => {
  let client: postgres.Sql;
  let db: MembershipDb;
  const envAtCollection = { ...process.env };
  // Shadows the file-level static imports: this suite runs the handlers
  // against the REAL database (TEST_DATABASE_URL), so it re-imports them
  // with the fake-db ../db mock removed.
  let dbSubscribeHandler: (ctx: any) => Response | Promise<Response>;
  let dbCancelHandler: (ctx: any) => Response | Promise<Response>;
  let dbResumeHandler: (ctx: any) => Response | Promise<Response>;

  beforeEach(() => {
    vi.resetAllMocks();
    process.env = { ...envAtCollection, TEST_DATABASE_URL };
    delete process.env.MIDTRANS_SERVER_KEY; // demo mode by default
  });

  afterEach(() => {
    process.env = envAtCollection;
    vi.restoreAllMocks();
  });

  beforeAll(async () => {
    client = postgres(TEST_DATABASE_URL!, { max: 1 });
    db = drizzle(client, { schema });
    vi.resetModules();
    vi.doUnmock("../db");
    ({ POST: dbSubscribeHandler } = await import("../src/pages/api/membership/subscribe"));
    ({ POST: dbCancelHandler, PUT: dbResumeHandler } = await import("../src/pages/api/membership/cancel"));
  });

  afterAll(async () => {
    await client.end();
  });

  /** A real user + session row, so validateSession resolves through the DB. */
  async function seedSession() {
    const userId = `u_${randomUUID().slice(0, 8)}`;
    const token = randomUUID();
    const email = `${userId}@aipedia.id`;
    await db.insert(schema.users).values({ id: userId, email, name: "Subscribe Test" });
    await db
      .insert(schema.sessions)
      .values({ id: token, userId, expiresAt: new Date(Date.now() + 3_600_000) });
    return { userId, token, email };
  }

  async function postTo(
    handler: (ctx: any) => Response | Promise<Response>,
    path: string,
    token: string | null,
    body: Record<string, unknown> = {},
  ) {
    const cookies = createMockCookies(token ? { [SESSION_COOKIE_NAME]: token } : {});
    const req = new Request(`http://localhost:4321${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return handler({ request: req, cookies } as any);
  }

  it("demo mode: subscribe activates the membership immediately", async () => {
    const { userId, token, email } = await seedSession();

    const res = await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, { plan: "pro" });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.demoMode).toBe(true);
    expect(data.plan).toBe("pro");
    expect(data.membership.status).toBe("active");

    const rows = await db
      .select()
      .from(schema.memberships)
      .where(eq(schema.memberships.userId, userId));
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("active");
    expect(rows[0].plan).toBe("pro");
    expect(rows[0].midtransSubscriptionId).toMatch(/^demo-sub-/);
    expect(rows[0].currentPeriodEnd.getTime()).toBeGreaterThan(Date.now());

    const grants = await db
      .select()
      .from(schema.entitlements)
      .where(and(eq(schema.entitlements.userId, userId), eq(schema.entitlements.grant, "membership/pro")));
    expect(grants).toHaveLength(1);
    expect(grants[0].expiresAt!.getTime()).toBe(rows[0].currentPeriodEnd.getTime());

    const orders = await db.select().from(schema.orders).where(eq(schema.orders.id, data.orderId));
    expect(orders).toHaveLength(1);
    expect(orders[0].status).toBe("paid");
    expect(orders[0].productSlug).toBe("membership/pro");
    expect(orders[0].customerEmail).toBe(email);
    expect(orders[0].amount).toBe(129000);
  });

  it("returns 409 when a live membership already exists (resubscribe re-tokenizes only after expiry)", async () => {
    const { token } = await seedSession();

    const first = await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, {});
    expect(first.status).toBe(200);

    const second = await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, {});
    expect(second.status).toBe(409);
  });

  it("live mode: creates the Snap first-payment transaction with tokenization enabled", async () => {
    process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-test-key-mock";
    process.env.MIDTRANS_IS_PRODUCTION = "false";

    const { token, email } = await seedSession();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({ token: "snap-membership-token", redirect_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-membership-token" }),
    } as any);

    const res = await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, { plan: "pro" });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.demoMode).toBe(false);
    expect(data.token).toBe("snap-membership-token");

    // Subscription-creation first-payment payload: recurring methods only
    // (card + GoPay tokenization), token saved for the Subscriptions API.
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe("https://app.sandbox.midtrans.com/snap/v1/transactions");
    const sentBody = JSON.parse(options?.body as string);
    expect(sentBody.transaction_details.gross_amount).toBe(129000);
    expect(sentBody.item_details[0].id).toBe("membership/pro");
    expect(sentBody.customer_details.email).toBe(email);
    expect(sentBody.enabled_payments).toEqual(["credit_card", "gopay"]);
    expect(sentBody.credit_card.save_token).toBe(true);
    expect(sentBody.metadata.membership_plan).toBe("pro");

    // Pending order recorded on the recurring rail
    const orders = await db.select().from(schema.orders).where(eq(schema.orders.id, data.orderId));
    expect(orders).toHaveLength(1);
    expect(orders[0].status).toBe("pending");
    expect(orders[0].productSlug).toBe("membership/pro");
  });

  describe("POST /api/membership/cancel", () => {
    it("returns 401 when there is no session", async () => {
      const res = await postTo(dbCancelHandler, "/api/membership/cancel", null, {});
      expect(res.status).toBe(401);
    });

    it("returns 404 when the member has no live membership", async () => {
      const { token } = await seedSession();
      const res = await postTo(dbCancelHandler, "/api/membership/cancel", token, {});
      expect(res.status).toBe(404);
    });

    it("demo mode: cancel flips the row to cancelling and leaves the grant until period end", async () => {
      const { userId, token } = await seedSession();
      await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, { plan: "pro" });

      const res = await postTo(dbCancelHandler, "/api/membership/cancel", token, {});
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.status).toBe("cancelling");
      expect(data.currentPeriodEnd).toBeTruthy();

      const rows = await db
        .select()
        .from(schema.memberships)
        .where(eq(schema.memberships.userId, userId));
      expect(rows[0].status).toBe("cancelling");
      expect(rows[0].canceledAt).not.toBeNull();

      // Grant untouched — the fail-closed expiry check lapses it at period end.
      const grants = await db
        .select()
        .from(schema.entitlements)
        .where(and(eq(schema.entitlements.userId, userId), eq(schema.entitlements.grant, "membership/pro")));
      expect(grants).toHaveLength(1);
      expect(grants[0].expiresAt!.getTime()).toBe(rows[0].currentPeriodEnd.getTime());
    });

    it("live mode: cancel calls the Midtrans disable endpoint", async () => {
      const { token } = await seedSession();
      // Subscribe in demo mode first — no fetch mock consumed, no network.
      const subscribeRes = await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, { plan: "pro" });
      const { orderId } = await (subscribeRes.json() as Promise<{ orderId: string }>);
      const row = (
        await db.select().from(schema.memberships).where(eq(schema.memberships.midtransSubscriptionId, `demo-sub-${orderId}`))
      )[0];
      await db
        .update(schema.memberships)
        .set({ midtransSubscriptionId: "sub-live-cancel-1" })
        .where(eq(schema.memberships.id, row.id));

      process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-test-key-mock";
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: "disabled" }),
      } as any);

      const res = await postTo(dbCancelHandler, "/api/membership/cancel", token, {});
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.status).toBe("cancelling");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, options] = fetchSpy.mock.calls[0];
      expect(url).toBe("https://api.sandbox.midtrans.com/v1/subscriptions/sub-live-cancel-1/disable");
      expect(options?.headers).toHaveProperty("Authorization");
    });

    it("live mode: Midtrans disable failure → 502 and the row stays active", async () => {
      const { userId, token } = await seedSession();
      const subscribeRes = await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, { plan: "pro" });
      const { orderId } = await (subscribeRes.json() as Promise<{ orderId: string }>);
      const row = (
        await db.select().from(schema.memberships).where(eq(schema.memberships.midtransSubscriptionId, `demo-sub-${orderId}`))
      )[0];
      await db
        .update(schema.memberships)
        .set({ midtransSubscriptionId: "sub-live-cancel-2" })
        .where(eq(schema.memberships.id, row.id));

      process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-test-key-mock";
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: false,
        text: async () => "Gateway Timeout",
      } as any);

      const res = await postTo(dbCancelHandler, "/api/membership/cancel", token, {});
      expect(res.status).toBe(502);

      const rows = await db
        .select()
        .from(schema.memberships)
        .where(eq(schema.memberships.userId, userId));
      expect(rows[0].status).toBe("active");
    });
  });

  describe("PUT /api/membership/cancel (resume)", () => {
    it("returns 404 when nothing is cancelling", async () => {
      const { token } = await seedSession();
      const cookies = createMockCookies({ [SESSION_COOKIE_NAME]: token });
      const req = new Request("http://localhost:4321/api/membership/cancel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const res = await dbResumeHandler({ request: req, cookies } as any);
      expect(res.status).toBe(404);
    });

    it("demo mode: resume flips cancelling back to active before the period ends", async () => {
      const { userId, token } = await seedSession();
      await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, {});
      await postTo(dbCancelHandler, "/api/membership/cancel", token, {});

      const cookies = createMockCookies({ [SESSION_COOKIE_NAME]: token });
      const req = new Request("http://localhost:4321/api/membership/cancel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const res = await dbResumeHandler({ request: req, cookies } as any);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.status).toBe("active");

      const rows = await db
        .select()
        .from(schema.memberships)
        .where(eq(schema.memberships.userId, userId));
      expect(rows[0].status).toBe("active");
      expect(rows[0].canceledAt).toBeNull();
    });

    it("returns 409 once the period has ended — resubscribe instead", async () => {
      const { userId, token } = await seedSession();
      await postTo(dbSubscribeHandler, "/api/membership/subscribe", token, {});
      await postTo(dbCancelHandler, "/api/membership/cancel", token, {});

      // Force the period into the past.
      const rows = await db
        .select()
        .from(schema.memberships)
        .where(eq(schema.memberships.userId, userId));
      await db
        .update(schema.memberships)
        .set({ currentPeriodEnd: new Date(Date.now() - 60_000) })
        .where(eq(schema.memberships.id, rows[0].id));

      const cookies = createMockCookies({ [SESSION_COOKIE_NAME]: token });
      const req = new Request("http://localhost:4321/api/membership/cancel", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const res = await dbResumeHandler({ request: req, cookies } as any);
      expect(res.status).toBe(409);
    });
  });
});

