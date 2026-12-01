import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { eq, and } from "drizzle-orm";
import * as schema from "../db/schema";
import {
  grantState,
  grantEntitlement,
  revokeEntitlement,
  extendEntitlement,
  getMemberStatus,
  type MemberOpsDb,
} from "../ops/member-ops";

/**
 * D7 support tooling tests.
 *
 * Pure `grantState` tests always run. The database-backed suite runs against
 * TEST_DATABASE_URL (a disposable PostgreSQL database with the committed
 * migrations applied); it is skipped when that variable is unset so the
 * offline unit suite stays green.
 */

describe("grantState (pure status shaping)", () => {
  const now = new Date("2026-12-01T00:00:00Z");

  it("reports perpetual grants with no expiry", () => {
    expect(grantState("course/ai-for-beginners", null, now)).toEqual({
      grant: "course/ai-for-beginners",
      expiresAt: null,
      state: "perpetual",
    });
  });

  it("fails closed: an expiry in the past is expired, not active", () => {
    const expired = grantState("membership/pro", new Date("2026-11-30T00:00:00Z"), now);
    expect(expired.state).toBe("expired");
  });

  it("reports future expiry as active", () => {
    const active = grantState("membership/pro", new Date("2026-12-31T00:00:00Z"), now);
    expect(active.state).toBe("active");
  });
});

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const runDbSuite = !!TEST_DATABASE_URL;

const describeDb = runDbSuite ? describe : describe.skip;

describeDb("member ops against a test database", () => {
  let client: postgres.Sql;
  let db: MemberOpsDb;
  const email = "member-ops-test@aipedia.id";
  const sessionToken = "member-ops-test-session";

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    client = postgres(TEST_DATABASE_URL!, { max: 1 });
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: "./db/migrations" });
  });

  afterAll(async () => {
    await client.end();
  });

  it("grant → grant appears in that user's grants on next session validation", async () => {
    await db
      .insert(schema.users)
      .values({ id: "u_member_ops_test", email, name: "Member Ops Test" })
      .onConflictDoNothing();
    await db
      .insert(schema.sessions)
      .values({
        id: sessionToken,
        userId: "u_member_ops_test",
        expiresAt: new Date(Date.now() + 60 * 1000),
      })
      .onConflictDoNothing();

    const result = await grantEntitlement(db, email, "course/ai-for-beginners");
    expect(result.ok).toBe(true);

    // validateSession is the app's session path; import after DATABASE_URL is set.
    const { validateSession, SESSION_COOKIE_NAME } = await import("../src/lib/auth");
    const cookies = {
      get: (key: string) =>
        key === SESSION_COOKIE_NAME ? { value: sessionToken } : undefined,
    } as any;
    const ctx = await validateSession(cookies);

    expect(ctx.user?.email).toBe(email);
    expect(ctx.grants).toContain("course/ai-for-beginners");
  });

  it("grant with expiry shows as active in member status", async () => {
    const result = await grantEntitlement(
      db,
      email,
      "membership/pro",
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    );
    expect(result.ok).toBe(true);

    const status = await getMemberStatus(db, email);
    expect(status).not.toBeNull();
    const pro = status!.grants.find((g) => g.grant === "membership/pro");
    expect(pro?.state).toBe("active");
  });

  it("granting an existing grant updates it instead of duplicating", async () => {
    const first = await grantEntitlement(db, email, "prompt/pack-x");
    const second = await grantEntitlement(db, email, "prompt/pack-x");
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);

    const rows = await db
      .select()
      .from(schema.entitlements)
      .where(and(eq(schema.entitlements.userId, "u_member_ops_test"), eq(schema.entitlements.grant, "prompt/pack-x")));
    expect(rows).toHaveLength(1);
  });

  it("extend moves a future expiry forward by the given days", async () => {
    await grantEntitlement(db, email, "membership/pro", new Date(Date.now() + 5 * 24 * 60 * 60 * 1000));
    const result = await extendEntitlement(db, email, "membership/pro", 30);
    expect(result.ok).toBe(true);

    const status = await getMemberStatus(db, email);
    const pro = status!.grants.find((g) => g.grant === "membership/pro")!;
    const remaining = new Date(pro.expiresAt!).getTime() - Date.now();
    expect(remaining).toBeGreaterThan(34 * 24 * 60 * 60 * 1000);
    expect(remaining).toBeLessThanOrEqual(36 * 24 * 60 * 60 * 1000);
  });

  it("extend refuses to touch a perpetual grant", async () => {
    await grantEntitlement(db, email, "prompt/pack-y");
    const result = await extendEntitlement(db, email, "prompt/pack-y", 30);
    expect(result).toEqual({ ok: false, reason: "perpetual_grant" });
  });

  it("revoke removes the grant, which disappears from the member's status", async () => {
    await grantEntitlement(db, email, "prompt/pack-z");
    const result = await revokeEntitlement(db, email, "prompt/pack-z");
    expect(result.ok).toBe(true);

    const status = await getMemberStatus(db, email);
    expect(status!.grants.find((g) => g.grant === "prompt/pack-z")).toBeUndefined();
  });

  it("every op reports user_not_found for an unknown email instead of creating a user", async () => {
    const ghost = "nobody@aipedia.id";
    expect(await grantEntitlement(db, ghost, "course/x")).toEqual({ ok: false, reason: "user_not_found" });
    expect(await revokeEntitlement(db, ghost, "course/x")).toEqual({ ok: false, reason: "user_not_found" });
    expect(await extendEntitlement(db, ghost, "course/x", 1)).toEqual({ ok: false, reason: "user_not_found" });
    expect(await getMemberStatus(db, ghost)).toBeNull();

    const users = await db.select().from(schema.users).where(eq(schema.users.email, ghost));
    expect(users).toHaveLength(0);
  });
});
