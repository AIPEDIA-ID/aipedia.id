import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  validateSession,
  createMockSession,
  destroySession,
  SESSION_COOKIE_NAME,
  BYPASS_COOKIE_NAME,
} from "../src/lib/auth";
import { isMockBypassActive } from "../src/lib/data/server";
import { GET as meHandler } from "../src/pages/api/auth/me";
import { GET as mockToggleHandler } from "../src/pages/api/auth/mock-toggle";
import { GET as mockLoginGet, POST as mockLoginPost } from "../src/pages/api/auth/mock-login";
import { AUTH_CONFIG, isProductionRuntime } from "../src/config/auth";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Make the production-runtime guard mockable so tests can simulate production.
vi.mock("../src/config/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/config/auth")>();
  return {
    ...actual,
    isProductionRuntime: vi.fn(() => false),
  };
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

function createRouteContext(cookies: any, urlStr: string) {
  return {
    cookies,
    url: new URL(urlStr),
    request: new Request(urlStr),
    redirect: vi.fn(
      (location: string, status?: number) =>
        new Response(null, { status: status ?? 302, headers: { Location: location } }),
    ),
  } as any;
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Recursively collect files under src/pages containing the given needle. */
function findPageReferences(needle: string): string[] {
  const pagesDir = path.join(repoRoot, "src", "pages");
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else if (readFileSync(full, "utf-8").includes(needle)) {
        offenders.push(path.relative(repoRoot, full));
      }
    }
  };
  walk(pagesDir);
  return offenders;
}

describe("Authentication & Session Logic (src/lib/auth)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isProductionRuntime).mockReturnValue(false);
  });

  it("validateSession returns unauthenticated context when no session cookie is present", async () => {
    const cookies = createMockCookies();
    const result = await validateSession(cookies);

    expect(result.user).toBeNull();
    expect(result.session).toBeNull();
    expect(result.grants).toEqual([]);
  });

  it("validateSession returns demo user and full access grants for mock session token", async () => {
    const cookies = createMockCookies({
      [SESSION_COOKIE_NAME]: "mock_session_demo",
    });

    const result = await validateSession(cookies);

    expect(result.user).not.toBeNull();
    expect(result.user?.id).toBe("u_demo");
    expect(result.user?.email).toBe("demo@aipedia.id");
    expect(result.grants).toContain("course/");
    expect(result.grants).toContain("prompts/");
    expect(result.grants).toContain("custom-ai/");
  });

  it("createMockSession sets standard httpOnly session cookie", () => {
    const cookies = createMockCookies();
    const token = createMockSession(cookies);

    expect(token).toBe("mock_session_demo");
    expect(cookies.set).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      "mock_session_demo",
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        maxAge: expect.any(Number),
      })
    );
  });

  it("destroySession removes session cookie and sets bypass cookie to false", async () => {
    const cookies = createMockCookies({
      [SESSION_COOKIE_NAME]: "mock_session_demo",
    });

    await destroySession(cookies);

    expect(cookies.delete).toHaveBeenCalledWith(SESSION_COOKIE_NAME, { path: "/" });
    expect(cookies.set).toHaveBeenCalledWith(
      BYPASS_COOKIE_NAME,
      "false",
      expect.objectContaining({
        path: "/",
        maxAge: expect.any(Number),
      })
    );
  });

  describe("isMockBypassActive", () => {
    it("respects explicit bypass cookie when set to true", () => {
      const cookies = createMockCookies({ [BYPASS_COOKIE_NAME]: "true" });
      expect(isMockBypassActive(cookies)).toBe(true);
    });

    it("respects explicit bypass cookie when set to false", () => {
      const cookies = createMockCookies({ [BYPASS_COOKIE_NAME]: "false" });
      expect(isMockBypassActive(cookies)).toBe(false);
    });
  });

  describe("GET /api/auth/me", () => {
    it("returns authenticated: false when no session exists", async () => {
      const cookies = createMockCookies();
      const res = await meHandler({ cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.authenticated).toBe(false);
      expect(data.user).toBeNull();
      expect(data.grants).toEqual([]);
    });

    it("returns authenticated: true with user details and grants when session exists", async () => {
      const cookies = createMockCookies({
        [SESSION_COOKIE_NAME]: "mock_session_demo",
      });

      const res = await meHandler({ cookies } as any);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.authenticated).toBe(true);
      expect(data.user?.id).toBe("u_demo");
      expect(data.user?.email).toBe("demo@aipedia.id");
      expect(data.grants.length).toBeGreaterThan(0);
    });
  });
});

describe("Development login", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isProductionRuntime).mockReturnValue(false);
  });

  it("creates a demo session and redirects to the member dashboard", async () => {
    const cookies = createMockCookies();
    const response = await mockLoginPost(createRouteContext(cookies, "http://localhost/api/auth/mock-login"));

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/app/dashboard");
    expect(cookies.get(SESSION_COOKIE_NAME)?.value).toBe("mock_session_demo");
  });

  it("preserves a local redirect path and query", async () => {
    const response = await mockLoginPost(createRouteContext(
      createMockCookies(),
      "http://localhost/api/auth/mock-login?redirect=%2Fapp%2Flibrary%3Fcategory%3Dcourse",
    ));

    expect(response.headers.get("Location")).toBe("/app/library?category=course");
  });

  it.each([
    "https://example.com",
    "//example.com",
    "/\\\\example.com",
    "/\n/example.com",
    "javascript:alert(1)",
  ])("rejects unsafe redirect %j", async (target) => {
    const response = await mockLoginPost(createRouteContext(
      createMockCookies(),
      `http://localhost/api/auth/mock-login?redirect=${encodeURIComponent(target)}`,
    ));

    expect(response.headers.get("Location")).toBe("/app/dashboard");
  });

  it.each([mockLoginGet, mockLoginPost])("does not create a session in production", async (handler) => {
    vi.mocked(isProductionRuntime).mockReturnValue(true);
    const cookies = createMockCookies();
    const response = await handler(createRouteContext(cookies, "http://localhost/api/auth/mock-login"));

    expect(response.status).toBe(404);
    expect(cookies.set).not.toHaveBeenCalled();
  });
});

describe("Production auth hardening (membership spec D1)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isProductionRuntime).mockReturnValue(false);
  });

  it("mockBypass defaults to false", () => {
    expect(AUTH_CONFIG.mockBypass).toBe(false);
  });

  it("email sign-in endpoint is removed from the repo", () => {
    const removedRoute = path.join(
      repoRoot,
      "src",
      "pages",
      "api",
      "auth",
      "sign-in",
      "email.ts",
    );
    expect(existsSync(removedRoute)).toBe(false);
  });

  it("no page references the removed email sign-in endpoint", () => {
    expect(findPageReferences("/api/auth/sign-in/email")).toEqual([]);
  });

  it("validateSession ignores mock session tokens in production", async () => {
    vi.mocked(isProductionRuntime).mockReturnValue(true);

    const cookies = createMockCookies({
      [SESSION_COOKIE_NAME]: "mock_session_demo",
    });
    const result = await validateSession(cookies);

    // Fail closed: a mock token must resolve to no user and no grants.
    expect(result.user).toBeNull();
    expect(result.session).toBeNull();
    expect(result.grants).toEqual([]);
  });

  it("isMockBypassActive ignores the bypass cookie in production", () => {
    vi.mocked(isProductionRuntime).mockReturnValue(true);

    const cookies = createMockCookies({ [BYPASS_COOKIE_NAME]: "true" });
    expect(isMockBypassActive(cookies)).toBe(false);
  });

  it("mock-toggle endpoint returns 404 in production", async () => {
    vi.mocked(isProductionRuntime).mockReturnValue(true);

    const res = await mockToggleHandler(
      createRouteContext(
        createMockCookies(),
        "http://localhost/api/auth/mock-toggle?enable=true",
      ),
    );
    expect(res.status).toBe(404);
  });

  it("mock-toggle endpoint toggles the bypass cookie outside production", async () => {
    const cookies = createMockCookies();

    const res = await mockToggleHandler(
      createRouteContext(
        cookies,
        "http://localhost/api/auth/mock-toggle?enable=true",
      ),
    );

    expect(res.status).toBe(302);
    expect(cookies.set).toHaveBeenCalledWith(
      BYPASS_COOKIE_NAME,
      "true",
      expect.objectContaining({ path: "/" }),
    );
  });
});
