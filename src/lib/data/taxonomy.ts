/**
 * Shared public catalog taxonomy.
 *
 * Single vocabulary every CatalogItem maps onto, replacing the three legacy
 * vocabularies (resource `Category` 7 values, assistant 2-value `category`,
 * Zod `TopicEnum` 8 values) at the view-model boundary. Legacy sources stay
 * untouched; mapping happens only when adapting into a CatalogItem.
 */

/** Public catalog category facets (Indonesian labels rendered by the UI). */
export const CATALOG_CATEGORIES = [
  "prompt",
  "visual",
  "asisten-ai",
  "kursus",
  "tutorial",
  "toolkit",
  "layanan",
] as const;

export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number];

/** Human-readable Indonesian labels for the shared taxonomy. */
export const CATALOG_CATEGORY_LABELS: Record<CatalogCategory, string> = {
  prompt: "Prompt",
  visual: "Visual",
  "asisten-ai": "Asisten AI",
  kursus: "Kursus",
  tutorial: "Tutorial",
  toolkit: "Toolkit",
  layanan: "Layanan",
};

/** Legacy 7-value resource category (src/lib/data/types.ts `Category`). */
export type LegacyResourceCategory =
  | "llm-prompt"
  | "visual-prompt"
  | "custom-ai"
  | "resource"
  | "tutorial"
  | "founder-space"
  | "course";

/**
 * Legacy resource category -> shared catalog category.
 * Exhaustive over the legacy union: adding a value there without a mapping
 * here is a compile-time error.
 */
export const RESOURCE_CATEGORY_TO_CATALOG: Record<LegacyResourceCategory, CatalogCategory> = {
  "llm-prompt": "prompt",
  "visual-prompt": "visual",
  "custom-ai": "asisten-ai",
  resource: "toolkit",
  tutorial: "tutorial",
  "founder-space": "toolkit",
  course: "kursus",
};

/** Legacy 2-value assistant category -> shared catalog category. */
export type LegacyAssistantCategory = "marketing" | "business";

export const ASSISTANT_CATEGORY_TO_CATALOG: Record<LegacyAssistantCategory, CatalogCategory> = {
  marketing: "asisten-ai",
  business: "asisten-ai",
};

/**
 * Zod TopicEnum values (resources/schema.ts) -> shared catalog category.
 * Topics are secondary facets on resources; they never widen the mapping
 * beyond the categories the resource category already implies, but the map
 * stays explicit so a future facet change is a conscious edit.
 */
export const TOPIC_TO_CATALOG: Record<string, CatalogCategory> = {
  "Marketing & Content": "prompt",
  "Business & Operations": "toolkit",
  "Productivity & Admin": "toolkit",
  "Career & CV": "toolkit",
  "Education / Learning": "kursus",
  "Copywriting & Communication": "prompt",
  "Customer Support": "toolkit",
  "Sales & Closing": "prompt",
};

/**
 * Map a legacy resource category to the shared taxonomy.
 * Unknown values throw instead of silently rendering as "uncategorized".
 */
export function catalogCategoryFromResourceCategory(category: string): CatalogCategory {
  const mapped = RESOURCE_CATEGORY_TO_CATALOG[category as LegacyResourceCategory];
  if (!mapped) {
    throw new Error(`No shared taxonomy mapping for resource category: "${category}"`);
  }
  return mapped;
}

/** Map a legacy assistant category to the shared taxonomy. */
export function catalogCategoryFromAssistantCategory(category: string): CatalogCategory {
  const mapped = ASSISTANT_CATEGORY_TO_CATALOG[category as LegacyAssistantCategory];
  if (!mapped) {
    throw new Error(`No shared taxonomy mapping for assistant category: "${category}"`);
  }
  return mapped;
}

/** Map a Zod TopicEnum value to the shared taxonomy. */
export function catalogCategoryFromTopic(topic: string): CatalogCategory {
  const mapped = TOPIC_TO_CATALOG[topic];
  if (!mapped) {
    throw new Error(`No shared taxonomy mapping for topic: "${topic}"`);
  }
  return mapped;
}
