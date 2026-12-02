import { describe, it, expect } from "vitest";
import { filterCatalogItems, matchesCatalogFilter } from "../src/lib/data/catalog";
import type { CatalogItem } from "../src/lib/data/catalog-item";

/**
 * Deterministic fixtures (no filesystem or SSOT dependency) exercising the
 * filter combinations on /catalog: kind segment + category chips + query.
 */
const fixture: CatalogItem[] = [
  {
    kind: "single",
    id: "starter-pack-prompt",
    title: "Starter Pack Prompt",
    description: "Kumpulan prompt dasar untuk memulai.",
    category: "prompt",
    href: "/products/starter-pack-prompt",
    price: 99000,
    checkoutSlug: "starter-pack-prompt",
    includes: [],
  },
  {
    kind: "bundle",
    id: "bundle-all-access",
    title: "Bundle All-Access",
    description: "Semua produk dan resource dalam satu akses.",
    category: "toolkit",
    href: "/products/bundle-all-access",
    price: 499000,
    checkoutSlug: "bundle-all-access",
    includes: [],
  },
  {
    kind: "specialist",
    id: "mita",
    title: "Mita",
    description: "Asisten AI untuk marketing dan konten sosial media.",
    category: "asisten-ai",
    href: "/spesialis/mita",
    price: 86000,
    checkoutSlug: "mita",
    role: "Marketing Specialist",
    themeColor: "#0071e3",
    image: "/character/mita.png",
    assistantCategory: "marketing",
  },
  {
    kind: "service",
    id: "software-qa",
    title: "Software QA",
    description: "Uji alur dan fitur aplikasi sebelum produk dirilis.",
    category: "layanan",
    href: "/services#software-qa",
    price: null,
    checkoutSlug: null,
    icon: "check",
  },
  {
    kind: "resource",
    id: "prompts/llm-prompt/contoh",
    title: "Contoh Prompt Iklan",
    description: "Template prompt untuk iklan bisnis.",
    category: "prompt",
    href: "/library/prompts/llm-prompt/contoh",
    price: null,
    checkoutSlug: null,
    accessLevel: "pro",
    tools: ["ChatGPT"],
    topics: ["Marketing & Content"],
  },
];

describe("catalog filter over fixtures", () => {
  it("filters by kind segment", () => {
    const specialists = filterCatalogItems(fixture, { kinds: ["specialist"] });
    expect(specialists.map((i) => i.id)).toEqual(["mita"]);
  });

  it("maps the Produk segment to single products and packs", () => {
    const products = filterCatalogItems(fixture, { kinds: ["single", "pack"] });
    expect(products.map((i) => i.id)).toEqual(["starter-pack-prompt"]);
  });

  it("filters by category", () => {
    const prompts = filterCatalogItems(fixture, { categories: ["prompt"] });
    expect(prompts.map((i) => i.id).sort()).toEqual([
      "prompts/llm-prompt/contoh",
      "starter-pack-prompt",
    ]);
  });

  it("filters by query over title and description, case-insensitively", () => {
    expect(filterCatalogItems(fixture, { query: "QA" }).map((i) => i.id)).toEqual(["software-qa"]);
    expect(filterCatalogItems(fixture, { query: "  MITA  " }).map((i) => i.id)).toEqual(["mita"]);
    expect(filterCatalogItems(fixture, { query: "iklan" }).map((i) => i.id)).toEqual([
      "prompts/llm-prompt/contoh",
    ]);
  });

  it("combines kind + category + query", () => {
    const combined = filterCatalogItems(fixture, {
      kinds: ["single", "bundle", "resource"],
      categories: ["prompt"],
      query: "prompt",
    });
    expect(combined.map((i) => i.id).sort()).toEqual([
      "prompts/llm-prompt/contoh",
      "starter-pack-prompt",
    ]);
  });

  it("combines kind + query with no category selected", () => {
    const combined = filterCatalogItems(fixture, { kinds: ["service"], query: "aplikasi" });
    expect(combined.map((i) => i.id)).toEqual(["software-qa"]);
  });

  it("returns an empty subset when nothing matches", () => {
    expect(
      filterCatalogItems(fixture, { kinds: ["bundle"], categories: ["layanan"] }),
    ).toEqual([]);
  });

  it("matchesCatalogFilter ignores whitespace-only queries", () => {
    expect(matchesCatalogFilter(fixture[0], { query: "   " })).toBe(true);
  });

  it("returns everything on an empty filter", () => {
    expect(filterCatalogItems(fixture, {})).toHaveLength(fixture.length);
  });
});
