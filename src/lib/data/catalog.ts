import type { CatalogItem, CatalogItemKind } from "./catalog-item";
import {
  adaptProduct,
  adaptBundle,
  adaptAssistant,
  adaptResource,
  adaptService,
} from "./catalog-item";
import { getCatalog, getResources } from "./server";
import { assistants } from "../../data/assistants";
import { services } from "../../data/services";

/**
 * Aggregates every legacy source into the unified CatalogItem view-model.
 * Read-only: the underlying sources (catalog.yaml, assistants SSOT, markdown
 * engine, services data) stay the sources of truth.
 */

export async function getCatalogItems(): Promise<CatalogItem[]> {
  const [catalog, resources] = await Promise.all([getCatalog(), getResources()]);

  const singles = catalog.products.map(adaptProduct);
  const bundles = catalog.bundles.map(adaptBundle);
  const specialists = assistants.map(adaptAssistant);
  const resourceItems = resources.map(adaptResource);
  const serviceItems = services.map(adaptService);

  return [...singles, ...bundles, ...specialists, ...resourceItems, ...serviceItems];
}

export interface CatalogFilter {
  kinds?: CatalogItemKind[];
  categories?: string[];
  /** Case-insensitive substring match over title and description. */
  query?: string;
}

/** Pure predicate: does one item match the filter? Exported for unit tests. */
export function matchesCatalogFilter(item: CatalogItem, filter: CatalogFilter): boolean {
  if (filter.kinds?.length && !filter.kinds.includes(item.kind)) {
    return false;
  }
  if (filter.categories?.length && !filter.categories.includes(item.category)) {
    return false;
  }
  if (filter.query) {
    const q = filter.query.trim().toLowerCase();
    if (q) {
      const haystack = `${item.title} ${item.description}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
  }
  return true;
}

/** Filter items by kind + category + query. Pure; exported for unit tests. */
export function filterCatalogItems(items: CatalogItem[], filter: CatalogFilter): CatalogItem[] {
  return items.filter((item) => matchesCatalogFilter(item, filter));
}
