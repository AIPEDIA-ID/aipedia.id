import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getCatalogItems, filterCatalogItems, matchesCatalogFilter } from "../src/lib/data/catalog";
import { parseAssistantPrice } from "../src/lib/data/price";
import {
  CATALOG_CATEGORIES,
  RESOURCE_CATEGORY_TO_CATALOG,
  ASSISTANT_CATEGORY_TO_CATALOG,
  TOPIC_TO_CATALOG,
  catalogCategoryFromResourceCategory,
  catalogCategoryFromAssistantCategory,
  catalogCategoryFromTopic,
} from "../src/lib/data/taxonomy";
import { adaptProduct, adaptBundle, adaptAssistant, adaptResource, adaptService } from "../src/lib/data/catalog-item";
import { assistants } from "../src/data/assistants";
import { services } from "../src/data/services";
import { getCatalog, getResources } from "../src/lib/data/server";
import type { CatalogItem } from "../src/lib/data/catalog-item";

// ---------------------------------------------------------------------------
// Price parser
// ---------------------------------------------------------------------------

describe("parseAssistantPrice", () => {
  it("parses the SSOT shorthand format", () => {
    expect(parseAssistantPrice("86k")).toBe(86000);
  });

  it("parses shorthand with whitespace and case variants", () => {
    expect(parseAssistantPrice(" 86K ")).toBe(86000);
    expect(parseAssistantPrice("1.5k")).toBe(1500);
  });

  it("parses plain integer and formatted IDR strings", () => {
    expect(parseAssistantPrice("86000")).toBe(86000);
    expect(parseAssistantPrice("Rp86.000")).toBe(86000);
  });

  it("throws on unparseable input instead of returning a wrong price", () => {
    expect(() => parseAssistantPrice("gratis")).toThrow();
    expect(() => parseAssistantPrice("")).toThrow();
  });
});

// ---------------------------------------------------------------------------
// Shared taxonomy mapping
// ---------------------------------------------------------------------------

describe("shared catalog taxonomy", () => {
  it("exposes the seven public categories", () => {
    expect([...CATALOG_CATEGORIES]).toEqual([
      "prompt",
      "visual",
      "asisten-ai",
      "kursus",
      "tutorial",
      "toolkit",
      "layanan",
    ]);
  });

  it("maps every legacy resource category with no uncategorized value", () => {
    const legacy = [
      "llm-prompt",
      "visual-prompt",
      "custom-ai",
      "resource",
      "tutorial",
      "founder-space",
      "course",
    ];
    expect(Object.keys(RESOURCE_CATEGORY_TO_CATALOG).sort()).toEqual([...legacy].sort());
    for (const value of legacy) {
      expect(catalogCategoryFromResourceCategory(value)).toBeDefined();
    }
  });

  it("maps every legacy assistant category", () => {
    expect(Object.keys(ASSISTANT_CATEGORY_TO_CATALOG).sort()).toEqual(["business", "marketing"]);
    expect(catalogCategoryFromAssistantCategory("marketing")).toBe("asisten-ai");
    expect(catalogCategoryFromAssistantCategory("business")).toBe("asisten-ai");
  });

  it("maps every Zod TopicEnum value", () => {
    const topics = [
      "Marketing & Content",
      "Business & Operations",
      "Productivity & Admin",
      "Career & CV",
      "Education / Learning",
      "Copywriting & Communication",
      "Customer Support",
      "Sales & Closing",
    ];
    expect(Object.keys(TOPIC_TO_CATALOG).sort()).toEqual([...topics].sort());
    for (const topic of topics) {
      expect(catalogCategoryFromTopic(topic)).toBeDefined();
    }
  });

  it("throws on unknown legacy values instead of emitting uncategorized", () => {
    expect(() => catalogCategoryFromResourceCategory("nonexistent")).toThrow();
    expect(() => catalogCategoryFromAssistantCategory("nonexistent")).toThrow();
    expect(() => catalogCategoryFromTopic("Nonexistent Topic")).toThrow();
  });
});

// ---------------------------------------------------------------------------
// Per-kind counts over the real sources
// ---------------------------------------------------------------------------

describe("unified catalog view-model", () => {
  let items: CatalogItem[];

  beforeAll(async () => {
    items = await getCatalogItems();
  });

  it("has exactly 13 single products from catalog.yaml", () => {
    expect(items.filter((i) => i.kind === "single")).toHaveLength(13);
  });

  it("has exactly 4 bundles with kind carried as data", () => {
    const bundles = items.filter((i) => i.kind === "bundle");
    expect(bundles).toHaveLength(4);
    for (const bundle of bundles) {
      expect(bundle.kind).toBe("bundle");
    }
    // The legacy slug convention still holds, but kind no longer depends on it.
    expect(bundles.every((b) => b.id.startsWith("bundle-"))).toBe(true);
  });

  it("has exactly 17 specialists from the SSOT", () => {
    expect(items.filter((i) => i.kind === "specialist")).toHaveLength(17);
  });

  it("has at least 101 resources from the content engine", () => {
    // 102 .md files exist under resources/, but README.md is a repo doc the
    // content engine deliberately excludes (getAllResources skips readme.md),
    // so 101 is the true content-item count (94 prompts, 1 course, 4 tutorials,
    // 1 founder-space, 1 download).
    expect(items.filter((i) => i.kind === "resource").length).toBeGreaterThanOrEqual(101);
  });

  it("has exactly 4 services from the data file", () => {
    expect(items.filter((i) => i.kind === "service")).toHaveLength(4);
  });

  it("carries a shared taxonomy category on every item", () => {
    for (const item of items) {
      expect(CATALOG_CATEGORIES).toContain(item.category);
    }
  });

  it("marks services as non-purchasable (no checkout SKU)", () => {
    for (const item of items.filter((i) => i.kind === "service")) {
      expect(item.checkoutSlug).toBeNull();
      expect(item.price).toBeNull();
    }
  });

  it("resolves specialist prices through the centralized parser", () => {
    for (const item of items.filter((i) => i.kind === "specialist")) {
      expect(item.price).toBe(86000);
    }
  });
});

// ---------------------------------------------------------------------------
// Filter functions
// ---------------------------------------------------------------------------

describe("catalog filter", () => {
  let items: CatalogItem[];

  beforeAll(async () => {
    items = await getCatalogItems();
  });

  it("filters by kind", () => {
    const specialists = filterCatalogItems(items, { kinds: ["specialist"] });
    expect(specialists).toHaveLength(17);
    expect(specialists.every((i) => i.kind === "specialist")).toBe(true);
  });

  it("filters by category", () => {
    const layanan = filterCatalogItems(items, { categories: ["layanan"] });
    expect(layanan).toHaveLength(4);
    expect(layanan.every((i) => i.kind === "service")).toBe(true);
  });

  it("filters by search query over title and description", () => {
    const results = filterCatalogItems(items, { query: "mita" });
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.some((i) => i.id === "mita")).toBe(true);
  });

  it("combines kind + category + query", () => {
    const combined = filterCatalogItems(items, {
      kinds: ["single", "bundle"],
      categories: ["toolkit"],
      query: "prompt",
    });
    expect(
      combined.every(
        (i) => (i.kind === "single" || i.kind === "bundle") && i.category === "toolkit",
      ),
    ).toBe(true);
    expect(combined.every((i) => `${i.title} ${i.description}`.toLowerCase().includes("prompt"))).toBe(true);
  });

  it("returns everything on an empty filter", () => {
    expect(filterCatalogItems(items, {})).toHaveLength(items.length);
  });

  it("matchesCatalogFilter is a pure predicate", () => {
    const specialist = items.find((i) => i.kind === "specialist")!;
    expect(matchesCatalogFilter(specialist, { kinds: ["specialist"] })).toBe(true);
    expect(matchesCatalogFilter(specialist, { kinds: ["service"] })).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// SSOT sync: generated files must match _docs/database/assistants.json
// ---------------------------------------------------------------------------

describe("specialist SSOT sync", () => {
  const ssot = JSON.parse(
    readFileSync(path.resolve("_docs/database/assistants.json"), "utf-8"),
  );
  const charactersJson = JSON.parse(readFileSync(path.resolve("src/data/characters.json"), "utf-8"));

  it("keeps assistants.ts identical to the SSOT for every tracked field", () => {
    const ssotById = new Map(ssot.characters.map((c: any) => [c.id, c]));
    expect(assistants).toHaveLength(ssot.characters.length);
    for (const assistant of assistants) {
      const source = ssotById.get(assistant.id);
      expect(source, `assistant ${assistant.id} missing from SSOT`).toBeDefined();
      expect(assistant.name).toBe(source.name);
      expect(assistant.role).toBe(source.role);
      expect(assistant.themeColor).toBe(source.themeColor);
      expect(assistant.category).toBe(source.category);
      expect(assistant.price).toBe(source.price);
      expect(assistant.description).toBe(source.description);
      expect(assistant.link).toBe(source.link);
      expect(assistant.conversationStarters).toEqual(source.conversationStarters);
    }
  });

  it("keeps characters.json identical to the SSOT for public fields", () => {
    const ssotById = new Map(ssot.characters.map((c: any) => [c.id, c]));
    expect(charactersJson.characters).toHaveLength(ssot.characters.length);
    for (const char of charactersJson.characters) {
      const source = ssotById.get(char.id);
      expect(source, `character ${char.id} missing from SSOT`).toBeDefined();
      expect(char.name).toBe(source.name);
      expect(char.role).toBe(source.role);
      expect(char.themeColor).toBe(source.themeColor);
      expect(char.category).toBe(source.category);
      expect(char.price).toBe(source.price);
      // Privacy filter: link and conversationStarters are stripped.
      expect(char.link).toBeUndefined();
      expect(char.conversationStarters).toBeUndefined();
    }
  });

  it("has the observed drift fixes applied (sona role, wilo themeColor)", () => {
    const sona = assistants.find((a) => a.id === "sona");
    const wilo = assistants.find((a) => a.id === "wilo");
    expect(sona?.role).toBe("Social Media Content Specialist");
    expect(wilo?.themeColor).toBe("#00FFA4");
  });
});

// ---------------------------------------------------------------------------
// Adapters over real source records
// ---------------------------------------------------------------------------

describe("catalog adapters", () => {
  it("adapts a real YAML product preserving slug and includes", async () => {
    const catalog = await getCatalog();
    const product = catalog.products.find((p) => p.slug === "starter-pack-prompt")!;
    const item = adaptProduct(product);
    expect(item.kind).toBe("single");
    expect(item.id).toBe("starter-pack-prompt");
    expect(item.checkoutSlug).toBe("starter-pack-prompt");
    expect(item.href).toBe("/products/starter-pack-prompt");
    expect(item.includes).toEqual(product.includes);
  });

  it("adapts a real bundle with kind data instead of slug convention", async () => {
    const catalog = await getCatalog();
    const bundle = catalog.bundles.find((b) => b.slug === "bundle-all-access")!;
    const item = adaptBundle(bundle);
    expect(item.kind).toBe("bundle");
    expect(item.id).toBe("bundle-all-access");
  });

  it("adapts a real specialist with parsed price", () => {
    const mita = assistants.find((a) => a.id === "mita")!;
    const item = adaptAssistant(mita);
    expect(item.kind).toBe("specialist");
    expect(item.price).toBe(86000);
    expect(item.category).toBe("asisten-ai");
    expect(item.href).toBe("/spesialis/mita");
  });

  it("adapts a real resource with mapped category", async () => {
    const resources = await getResources();
    const resource = resources[0];
    const item = adaptResource(resource);
    expect(item.kind).toBe("resource");
    expect(item.category).toBe(catalogCategoryFromResourceCategory(resource.category));
    expect(item.checkoutSlug).toBeNull();
  });

  it("adapts a real service as informational only", () => {
    const item = adaptService(services[0]);
    expect(item.kind).toBe("service");
    expect(item.category).toBe("layanan");
    expect(item.checkoutSlug).toBeNull();
    expect(item.price).toBeNull();
  });
});
