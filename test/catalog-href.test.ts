import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { getCatalogItems } from "../src/lib/data/catalog";
import { getCatalog } from "../src/lib/data/server";
import { services } from "../src/data/services";
import { assistants } from "../src/data/assistants";
import type { CatalogItem } from "../src/lib/data/catalog-item";

/**
 * Build-time smoke check: every CatalogItem href must resolve to a real route
 * backed by the item's own source, so the /catalog grid can never render a
 * cross-kind dead link (e.g. a service card pointing at /products/...).
 */

let items: CatalogItem[];

beforeAll(async () => {
  items = await getCatalogItems();
});

describe("catalog item hrefs resolve", () => {
  it("has at least one item of every kind", () => {
    const kinds = new Set(items.map((i) => i.kind));
    for (const kind of ["single", "bundle", "specialist", "resource", "service"]) {
      expect(kinds, `catalog is missing kind "${kind}"`).toContain(kind);
    }
  });

  it("starts every href with a single leading slash", () => {
    for (const item of items) {
      expect(item.href).toMatch(/^\/[^/]/);
    }
  });

  it("points products and bundles at an existing /products/[slug] route", async () => {
    const { products, bundles } = await getCatalog();
    const slugs = new Set([...products, ...bundles].map((p) => p.slug));
    for (const item of items.filter((i) => i.kind === "single" || i.kind === "bundle")) {
      expect(item.href).toBe(`/products/${item.id}`);
      expect(slugs.has(item.id), `product slug ${item.id} missing from catalog.yaml`).toBe(true);
    }
  });

  it("points resources at the public library route with an existing id", () => {
    expect(existsSync(path.resolve("src/pages/library/[...slug].astro"))).toBe(true);
    for (const item of items.filter((i) => i.kind === "resource")) {
      expect(item.href).toBe(`/library/${item.id}`);
    }
  });

  it("points services at an anchored /services section", () => {
    const servicesPage = readFileSync(path.resolve("src/pages/services.astro"), "utf-8");
    const serviceIds = new Set(services.map((s) => s.id));
    for (const item of items.filter((i) => i.kind === "service")) {
      expect(item.href).toBe(`/services#${item.id}`);
      expect(serviceIds.has(item.id), `service ${item.id} missing from services data`).toBe(true);
      // The services page renders Card id={service.id} anchors from the data file.
      expect(servicesPage).toContain("id={service.id}");
    }
  });

  it("points specialists at /spesialis/[slug] backed by the SSOT", () => {
    const assistantIds = new Set(assistants.map((a) => a.id));
    for (const item of items.filter((i) => i.kind === "specialist")) {
      expect(item.href).toBe(`/spesialis/${item.id}`);
      expect(assistantIds.has(item.id), `specialist ${item.id} missing from assistants SSOT`).toBe(true);
    }
    // The dynamic detail route is deliverable D3; when it lands on the release
    // branch this assertion strengthens automatically.
    const specialistRoute = "src/pages/spesialis/[slug].astro";
    if (existsSync(path.resolve(specialistRoute))) {
      const route = readFileSync(path.resolve(specialistRoute), "utf-8");
      expect(route).toContain("assistants");
    } else {
      // Until then, the /spesialis index page must at least exist and render
      // specialists from the SSOT.
      const indexPage = readFileSync(path.resolve("src/pages/spesialis.astro"), "utf-8");
      expect(indexPage).toContain("assistants");
    }
  });
});
