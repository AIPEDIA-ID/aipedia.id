export type Category =
  | "llm-prompt"
  | "visual-prompt"
  | "custom-ai"
  | "resource"
  | "tutorial"
  | "founder-space"
  | "course";

export type AccessLevel = "free" | "starter" | "pro";

export type Resource = {
  id: string;
  title: string;
  description: string;
  category: Category;
  access_level: AccessLevel;
  teaser: string;
  tools: string[];
  topics: string[];
  thumbnail?: string;
  prompt_preview?: string;
  steps?: string[];
  tips?: string[];
  body?: string;
  modules?: { title: string; sequence: number; video_url?: string; notes?: string }[];
};

export type PublicResource = {
  id: string;
  title: string;
  description: string;
  category: Category;
  access_level: AccessLevel;
  teaser: string;
  tools: string[];
  topics: string[];
  thumbnail?: string;
  moduleCount?: number;
};

export type Product = {
  slug: string;
  title: string;
  description: string;
  price: number;
  currency: "IDR";
  includes: string[];
  visibility: "public";
  thumbnail?: string;
  features?: string[];
  originalPrice?: number;
  badge?: string;
  // Tier of content this product unlocks (null/absent for legacy entries).
  access_level?: "free" | "starter" | "pro";
};

export type Bundle = Product;

export type User = {
  id: string;
  name: string;
  email: string;
};

export type OrderStatus = "paid" | "pending" | "failed";

export type Order = {
  id: string;
  date: string;
  productSlug: string;
  productTitle: string;
  amount: number;
  currency: "IDR";
  status: OrderStatus;
};

export type Grant = string;

/**
 * Membership lifecycle as the UI sees it (mirrors db membership_status enum).
 * "none" means no livable membership row exists for the user.
 */
export type MembershipStatus = "active" | "past_due" | "cancelling" | "expired";

export type MembershipView = {
  plan: string;
  status: MembershipStatus;
  /** ISO timestamp of the current period end (renewal or access end). */
  currentPeriodEnd: string;
  /** ISO timestamp of the member's cancel request, when present. */
  canceledAt?: string;
};
