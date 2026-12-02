import type { Product, Bundle, Resource } from "./types";
import type { Service } from "../../data/services";
import type { CatalogCategory } from "./taxonomy";
import { parseAssistantPrice } from "./price";
import {
  catalogCategoryFromResourceCategory,
  catalogCategoryFromAssistantCategory,
} from "./taxonomy";
import { assistants } from "../../data/assistants";

/**
 * Unified read-only view-model over the four legacy sources.
 *
 * This layer only READS: products/bundles from `resources/catalog.yaml`
 * (via getCatalog), specialists from the generated `src/data/assistants.ts`
 * (SSOT: `_docs/database/assistants.json`), resources from the markdown
 * content engine, and services from `src/data/services.ts`. It never feeds
 * checkout — `src/pages/api/checkout.ts` keeps its own resolution order
 * (catalog -> assistants, alias `pro` -> `bundle-all-access`).
 */

export type CatalogItemKind = "single" | "bundle" | "specialist" | "pack" | "resource" | "service";

interface CatalogItemBase {
  /** Stable identifier; for products/bundles this is the checkout slug. */
  id: string;
  title: string;
  description: string;
  /** Shared public taxonomy facet. */
  category: CatalogCategory;
  /** Detail page href on the public site. */
  href: string;
  thumbnail?: string;
  badge?: string;
  /** Integer IDR price; null for non-purchasable or free items. */
  price: number | null;
  /** Services are informational only and never checkout SKUs. */
  checkoutSlug: string | null;
}

export type SingleCatalogItem = CatalogItemBase & {
  kind: "single";
  /** Grant strings this product unlocks (resource ids or path prefixes). */
  includes: string[];
  originalPrice?: number;
  features?: string[];
};

export type BundleCatalogItem = CatalogItemBase & {
  kind: "bundle";
  /** Bundle-ness is data now; the `bundle-` slug prefix stays untouched. */
  includes: string[];
  originalPrice?: number;
  features?: string[];
};

export type SpecialistCatalogItem = CatalogItemBase & {
  kind: "specialist";
  role: string;
  themeColor: string;
  image: string;
  /** Assistant category label ("marketing" | "business"). */
  assistantCategory: "marketing" | "business";
};

export type PackCatalogItem = CatalogItemBase & {
  kind: "pack";
};

export type ResourceCatalogItem = CatalogItemBase & {
  kind: "resource";
  accessLevel: "free" | "starter" | "pro";
  tools: string[];
  topics: string[];
};

export type ServiceCatalogItem = CatalogItemBase & {
  kind: "service";
  icon: string;
};

export type CatalogItem =
  | SingleCatalogItem
  | BundleCatalogItem
  | SpecialistCatalogItem
  | PackCatalogItem
  | ResourceCatalogItem
  | ServiceCatalogItem;

/** Adapt a YAML product into a single (non-bundle) catalog item. */
export function adaptProduct(product: Product): SingleCatalogItem {
  return {
    kind: "single",
    id: product.slug,
    title: product.title,
    description: product.description,
    category: "toolkit",
    href: `/products/${product.slug}`,
    thumbnail: product.thumbnail,
    badge: product.badge,
    price: product.price,
    checkoutSlug: product.slug,
    includes: product.includes,
    originalPrice: product.originalPrice,
    features: product.features,
  };
}

/** Adapt a YAML bundle into a bundle catalog item (kind is data, not slug convention). */
export function adaptBundle(bundle: Bundle): BundleCatalogItem {
  return {
    kind: "bundle",
    id: bundle.slug,
    title: bundle.title,
    description: bundle.description,
    category: "toolkit",
    href: `/products/${bundle.slug}`,
    thumbnail: bundle.thumbnail,
    badge: bundle.badge,
    price: bundle.price,
    checkoutSlug: bundle.slug,
    includes: bundle.includes,
    originalPrice: bundle.originalPrice,
    features: bundle.features,
  };
}

/** Adapt a specialist from the SSOT-generated assistants data. */
export function adaptAssistant(assistant: (typeof assistants)[number]): SpecialistCatalogItem {
  return {
    kind: "specialist",
    id: assistant.id,
    title: assistant.name,
    description: assistant.description,
    category: catalogCategoryFromAssistantCategory(assistant.category),
    href: `/spesialis/${assistant.id}`,
    thumbnail: assistant.image,
    price: parseAssistantPrice(assistant.price),
    checkoutSlug: assistant.id,
    role: assistant.role,
    themeColor: assistant.themeColor,
    image: assistant.image,
    assistantCategory: assistant.category,
  };
}

/** Adapt a content-engine resource (prompt, course, tutorial, toolkit). */
export function adaptResource(resource: Resource): ResourceCatalogItem {
  return {
    kind: "resource",
    id: resource.id,
    title: resource.title,
    description: resource.description,
    category: catalogCategoryFromResourceCategory(resource.category),
    href: `/library/${resource.id}`,
    thumbnail: resource.thumbnail,
    price: null,
    checkoutSlug: null,
    accessLevel: resource.access_level,
    tools: resource.tools,
    topics: resource.topics,
  };
}

/** Adapt an informational service (never a checkout SKU). */
export function adaptService(service: Service): ServiceCatalogItem {
  return {
    kind: "service",
    id: service.id,
    title: service.title,
    description: service.description,
    category: "layanan",
    href: `/services#${service.id}`,
    thumbnail: undefined,
    price: null,
    checkoutSlug: null,
    icon: service.icon,
  };
}
