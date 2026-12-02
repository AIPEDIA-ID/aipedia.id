import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";

/**
 * Applies the committed Drizzle migrations once, before workers spawn, when a
 * disposable test database is provided via TEST_DATABASE_URL. Per-file
 * `migrate` calls (test/member-ops.test.ts) then no-op.
 */
export default async function () {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;

  const client = postgres(url, { max: 1 });
  try {
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: "./db/migrations" });
    // A disposable test database must start empty every run: rows left by a
    // previous run break fixtures that use fixed ids (member-ops session
    // tokens, membership order ids) and expire between runs.
    await db.execute(
      `TRUNCATE users, sessions, entitlements, orders, memberships CASCADE`,
    );
  } finally {
    await client.end();
  }
}
