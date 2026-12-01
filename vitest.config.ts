import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // Map the disposable test database onto DATABASE_URL so the DB-backed
    // suites (webhook membership lifecycle, membership routes, member ops)
    // exercise the real code path. Unset → offline unit suite; DB tests skip.
    env: process.env.TEST_DATABASE_URL
      ? { DATABASE_URL: process.env.TEST_DATABASE_URL }
      : undefined,
    globalSetup: process.env.TEST_DATABASE_URL ? ["./test/global-setup.ts"] : undefined,
  },
});
