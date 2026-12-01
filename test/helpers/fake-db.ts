import { expect } from "vitest";

export type FakeRow = Record<string, unknown>;

/**
 * Shared mutable state for the fake Drizzle db. Create one per test
 * (or per describe block) and reset it in beforeEach.
 */
export type FakeDbState = {
  users: FakeRow[];
  orders: FakeRow[];
  entitlements: FakeRow[];
  sessions: FakeRow[];
  otherInserts: { table: string; values: FakeRow }[];
};

export function createFakeDbState(): FakeDbState {
  return {
    users: [],
    orders: [],
    entitlements: [],
    sessions: [],
    otherInserts: [],
  };
}

export function resetFakeDbState(state: FakeDbState): void {
  state.users.length = 0;
  state.orders.length = 0;
  state.entitlements.length = 0;
  state.sessions.length = 0;
  state.otherInserts.length = 0;
}

type AnyTable = Record<string, unknown>;

/**
 * Builds a minimal chainable stand-in for the Drizzle postgres.js client.
 * Only implements the call shapes the API routes use:
 *   select().from(t).where().limit()
 *   insert(t).values(v)                            (thenable)
 *   insert(t).values(v).returning()
 *   insert(t).values(v).onConflictDoNothing().catch(h)
 *   insert(t).values(v).catch(h)
 *   update(t).set(v).where()
 * Rows land in the state bucket matching the table so tests can assert on them.
 *
 * Inline usage (vi.mock must be hoisted at the top of each test file):
 *
 *   const dbState = vi.hoisted(createFakeDbState);
 *   vi.mock("../db", async (importOriginal) => {
 *     const actual = await importOriginal<typeof import("../db")>();
 *     const { createFakeDb } = await import("./helpers/fake-db");
 *     return { ...actual, db: createFakeDb(actual.schema, dbState) };
 *   });
 */
export function createFakeDb(schema: Record<string, AnyTable>, state: FakeDbState) {
  const tableName = (table: AnyTable): string => {
    for (const name of ["users", "orders", "entitlements", "sessions"] as const) {
      if (table === schema[name]) return name;
    }
    return "unknown";
  };

  const thenable = (exec: () => Promise<unknown>) => {
    const p: Record<string, unknown> = {
      then: (onFulfilled: any, onRejected: any) => exec().then(onFulfilled, onRejected),
    };
    p.returning = async () => exec();
    p.onConflictDoNothing = () => thenable(exec);
    p.catch = (onRejected: (e: unknown) => void) => exec().catch(onRejected);
    return p;
  };

  return {
    select: () => ({
      from: (table: AnyTable) => ({
        where: () => ({
          limit: async () => {
            const name = tableName(table);
            if (name === "users") return state.users;
            if (name === "orders") return state.orders;
            return [];
          },
        }),
      }),
    }),
    insert: (table: AnyTable) => ({
      values: (v: FakeRow) => {
        const exec = async () => {
          const name = tableName(table);
          if (name === "users") state.users.push({ ...v });
          else if (name === "orders") state.orders.push({ ...v });
          else if (name === "entitlements") state.entitlements.push({ ...v });
          else if (name === "sessions") state.sessions.push({ ...v });
          else state.otherInserts.push({ table: name, values: { ...v } });
          return [v];
        };
        return thenable(exec);
      },
    }),
    update: () => ({
      set: (_v: FakeRow) => ({
        where: async () => undefined,
      }),
    }),
  };
}

/** Assert an inserted entitlement carries no expiry — a perpetual grant. */
export function expectPerpetual(row: FakeRow): void {
  // Grant rows are inserted without an expiresAt key, so the column's
  // null default applies: the grant never expires.
  expect(row.expiresAt).toBeUndefined();
}
