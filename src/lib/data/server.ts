import path from "node:path";
import type { Resource, Product, Bundle, User, Order, MembershipView } from "./types";
import { db as appDb, schema } from "../../../db";
import { eq, desc } from "drizzle-orm";
import { getAllResources, getResourceById as getResourceByIdFromEngine, getCatalog as getCatalogFromEngine } from "../../../resources/index.ts";
import { mockUser, mockLoggedIn, mockGrants, mockOrders, products as fallbackProducts, bundles as fallbackBundles } from "../../data/catalog";
import { resources as fallbackResources } from "../../data/resources";

// In Astro static build, Vite bundles modules into virtual chunks where import.meta.url is not in src/lib/data.
// process.cwd() is always the project root during build and dev.
const resourcesDir = (typeof process !== "undefined" && typeof process.cwd === "function")
  ? path.resolve(process.cwd(), "resources")
  : "";

function adaptResource(item: { id: string; data: Record<string, any>; content: string }): Resource {
  const d = item.data;
  return {
    id: item.id,
    title: d.title || item.id,
    description: d.description || "",
    category: (d.category as any) || "llm-prompt",
    // Honor the content tier end-to-end; an unknown value maps to 'pro' so it
    // can never silently read as free (canAccess fails closed on it anyway).
    access_level:
      d.access_level === "free" || d.access_level === "starter" || d.access_level === "pro"
        ? d.access_level
        : "pro",
    teaser: d.teaser || d.description || "",
    tools: Array.isArray(d.tools) ? d.tools : [],
    topics: Array.isArray(d.topics) ? d.topics : [],
    thumbnail: d.thumbnail,
    prompt_preview: d.prompt_preview,
    steps: Array.isArray(d.steps) ? d.steps : undefined,
    tips: Array.isArray(d.tips) ? d.tips : undefined,
    body: item.content || undefined,
    modules: Array.isArray(d.modules)
      ? d.modules.map((module: Record<string, any>) => ({
          title: String(module.title || ""),
          sequence: Number(module.sequence) || 0,
          video_url: typeof module.video_url === "string" ? module.video_url : undefined,
          notes: typeof module.notes === "string" ? module.notes : undefined,
        }))
      : undefined,
  };
}

export async function getResources(): Promise<Resource[]> {
  try {
    const items = getAllResources(resourcesDir);
    if (!items || !items.length) return fallbackResources;
    return items.map(adaptResource);
  } catch (_e) {
    return fallbackResources;
  }
}

export async function getResourceById(id: string): Promise<Resource | null> {
  try {
    const item = getResourceByIdFromEngine(id, resourcesDir);
    if (!item) return fallbackResources.find((r) => r.id === id) ?? null;
    return adaptResource(item);
  } catch (_e) {
    return fallbackResources.find((r) => r.id === id) ?? null;
  }
}

export async function getCatalog(): Promise<{ products: Product[]; bundles: Bundle[] }> {
  try {
    const catalog = getCatalogFromEngine(resourcesDir);
    // Honor the product tier end-to-end; unknown values drop the field so a
    // product can never read as a tier it is not.
    const accessLevel = (v: any): "free" | "starter" | "pro" | undefined =>
      v === "free" || v === "starter" || v === "pro" ? v : undefined;

    const products: Product[] = (catalog.products || []).map((p: any) => ({
      slug: p.slug || "product",
      title: p.title,
      description: p.description,
      price: p.price,
      originalPrice: p.originalPrice || undefined,
      currency: "IDR",
      includes: p.includes || [],
      visibility: "public",
      thumbnail: p.thumbnail,
      badge: p.badge || undefined,
      access_level: accessLevel(p.access_level),
      features: Array.isArray(p.features) ? p.features : undefined,
    }));

    const bundles: Bundle[] = (catalog.bundles || []).map((b: any) => ({
      slug: b.slug || "bundle",
      title: b.title,
      description: b.description,
      price: b.price,
      originalPrice: b.originalPrice || undefined,
      currency: "IDR",
      includes: b.includes || [],
      visibility: "public",
      thumbnail: b.thumbnail,
      badge: b.badge || undefined,
      access_level: accessLevel(b.access_level),
      features: Array.isArray(b.features) ? b.features : undefined,
    }));

    if (!products.length && !bundles.length) {
      return { products: fallbackProducts, bundles: fallbackBundles };
    }
    return { products, bundles };
  } catch (_e) {
    return { products: fallbackProducts, bundles: fallbackBundles };
  }
}

import type { AstroCookies } from "astro";
import { AUTH_CONFIG, isProductionRuntime } from "../../config/auth";
import { validateSession, BYPASS_COOKIE_NAME } from "../auth";

export function isMockBypassActive(cookies?: AstroCookies): boolean {
  // The bypass cookie is a demo affordance and is ignored in production.
  if (isProductionRuntime()) return false;
  const cookieVal = cookies?.get(BYPASS_COOKIE_NAME)?.value;
  if (cookieVal === "true") return true;
  if (cookieVal === "false") return false;
  return AUTH_CONFIG.mockBypass;
}

export async function getCurrentUser(cookies?: AstroCookies): Promise<User | null> {
  // 1. Check if mock bypass is active
  if (isMockBypassActive(cookies)) {
    return mockUser;
  }

  // 2. If cookies available, validate session
  if (cookies) {
    const auth = await validateSession(cookies);
    if (auth.user) {
      return {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email,
      };
    }
  }

  return null;
}

export async function getGrants(userId: string, cookies?: AstroCookies): Promise<string[]> {
  if (isMockBypassActive(cookies)) {
    return mockGrants;
  }

  if (cookies) {
    const auth = await validateSession(cookies);
    if (auth.user && auth.user.id === userId) {
      return auth.grants;
    }
  }

  if (userId === mockUser.id) {
    return mockGrants;
  }

  return [];
}

export async function getOrders(userId: string, cookies?: AstroCookies): Promise<Order[]> {
  if (isMockBypassActive(cookies) || userId === mockUser.id) {
    return mockOrders;
  }
  return [];
}

export async function getOrder(orderId: string): Promise<Order | null> {
  return mockOrders.find((o) => o.id === orderId) ?? null;
}

/**
 * The user's membership row for UI surfaces, through the same seam as
 * getCurrentUser/getGrants. Returns null when no livable membership exists
 * (signed out, no row, or the only row is expired). DB unavailable (build
 * time) → null, matching the null-stub convention in db/index.ts.
 */
export async function getMembershipForUser(
  userId: string,
  cookies?: AstroCookies,
): Promise<MembershipView | null> {
  if (isMockBypassActive(cookies) || userId === mockUser.id || !appDb) {
    return null;
  }

  try {
    const rows = await appDb
      .select()
      .from(schema.memberships)
      .where(eq(schema.memberships.userId, userId))
      .orderBy(desc(schema.memberships.createdAt))
      .limit(1);

    const membership = rows[0];
    // Expired rows still surface: the spec's lifecycle table requires the
    // account page to show the lapsed state (what was lost + resubscribe),
    // not a generic "not subscribed" card. The fail-closed access check has
    // already lapsed the grants; presentation is the expired view.
    if (!membership) return null;

    return {
      plan: membership.plan,
      status: membership.status,
      currentPeriodEnd: membership.currentPeriodEnd.toISOString(),
      canceledAt: membership.canceledAt ? membership.canceledAt.toISOString() : undefined,
    };
  } catch (error) {
    console.error("[Data] Failed to load membership:", error);
    return null;
  }
}
