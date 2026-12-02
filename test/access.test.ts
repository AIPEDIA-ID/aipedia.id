import { describe, it, expect } from "vitest";
import { pathCovers, canAccess } from "../src/lib/access";
import { toPublicView } from "../src/lib/content";
import type { Resource } from "../src/lib/data/types";

describe("pathCovers", () => {
  it("exact match returns true", () => {
    expect(pathCovers("course/ai-untuk-pemula", "course/ai-untuk-pemula")).toBe(true);
  });

  it("folder match returns true", () => {
    expect(pathCovers("course", "course/ai-untuk-pemula")).toBe(true);
    expect(pathCovers("llm-prompt/", "llm-prompt/email-penjualan-otomatis")).toBe(true);
  });

  it("sibling course vs courses/x returns false", () => {
    expect(pathCovers("course", "courses/ai-untuk-pemula")).toBe(false);
  });

  it("empty grants returns false for paid resource", () => {
    expect(pathCovers("course/ai-untuk-pemula", "llm-prompt/email-penjualan-otomatis")).toBe(false);
  });

  it("unrelated grant returns false", () => {
    expect(pathCovers("founder-space/strategi-go-to-market-ai", "course/ai-untuk-pemula")).toBe(false);
  });

  it("bundle-all-access and wildcard grants cover all resources", () => {
    expect(pathCovers("bundle-all-access", "course/ai-untuk-pemula")).toBe(true);
    expect(pathCovers("pro", "llm-prompt/email-penjualan-otomatis")).toBe(true);
    expect(pathCovers("*", "visual-prompt/midjourney-banner-promosi")).toBe(true);
  });
});

describe("canAccess", () => {
  const freeResource = { id: "llm-prompt/chatgpt-pemasaran-umkm", access_level: "free" as const };
  const starterResource = { id: "llm-prompt/email-penjualan-otomatis", access_level: "starter" as const };
  const proResource = { id: "course/ai-untuk-pemula", access_level: "pro" as const };
  const future = new Date("2030-01-01T00:00:00Z");
  const past = new Date("2020-01-01T00:00:00Z");

  it("free resource returns true with empty grants (signed-out)", () => {
    expect(canAccess(freeResource, [])).toBe(true);
  });

  it("starter resource returns false with empty grants", () => {
    expect(canAccess(starterResource, [])).toBe(false);
  });

  it("pro resource returns false with empty grants", () => {
    expect(canAccess(proResource, [])).toBe(false);
  });

  it("resource returns true with matching path grant", () => {
    expect(canAccess(proResource, ["course/ai-untuk-pemula"])).toBe(true);
  });

  it("resource returns true with folder grant", () => {
    expect(canAccess(proResource, ["course"])).toBe(true);
  });

  it("resource returns false with non-matching (dangling) grant", () => {
    expect(canAccess(starterResource, ["llm-prompt/chatgpt-pemasaran-umkm"])).toBe(false);
  });

  it("expired grant denies access", () => {
    expect(
      canAccess(starterResource, [{ grant: "llm-prompt/email-penjualan-otomatis", expiresAt: past }]),
    ).toBe(false);
  });

  it("grant expiring exactly now denies access (fail-closed boundary)", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(
      canAccess(starterResource, [{ grant: "llm-prompt/email-penjualan-otomatis", expiresAt: now }], now),
    ).toBe(false);
  });

  it("active expiring grant allows access", () => {
    expect(
      canAccess(starterResource, [{ grant: "llm-prompt/email-penjualan-otomatis", expiresAt: future }]),
    ).toBe(true);
  });

  it("null expiry is perpetual", () => {
    expect(
      canAccess(proResource, [{ grant: "course/ai-untuk-pemula", expiresAt: null }]),
    ).toBe(true);
  });

  it("pro grant covers starter content (tier hierarchy)", () => {
    expect(canAccess(starterResource, ["pro"])).toBe(true);
  });

  it("membership/pro grant covers starter and pro content", () => {
    expect(canAccess(starterResource, ["membership/pro"])).toBe(true);
    expect(canAccess(proResource, ["membership/pro"])).toBe(true);
  });

  it("membership/starter grant covers starter but not pro content", () => {
    expect(canAccess(starterResource, ["membership/starter"])).toBe(true);
    expect(canAccess(proResource, ["membership/starter"])).toBe(false);
  });

  it("expired membership grant denies access", () => {
    expect(
      canAccess(starterResource, [{ grant: "membership/pro", expiresAt: past }]),
    ).toBe(false);
  });

  it("unknown membership plan denies access (fail-closed)", () => {
    expect(canAccess(starterResource, ["membership/enterprise"])).toBe(false);
  });

  it("unknown tier denies access even with wildcard grant (fail-closed)", () => {
    const unknownTier = { id: "course/ai-untuk-pemula", access_level: "paid" as never };
    expect(canAccess(unknownTier, ["*"])).toBe(false);
    expect(canAccess(unknownTier, ["membership/pro"])).toBe(false);
  });

  it("all-access grants cover paid content", () => {
    expect(canAccess(proResource, ["*"])).toBe(true);
    expect(canAccess(proResource, ["bundle-all-access"])).toBe(true);
  });
});

describe("toPublicView", () => {
  const fullResource: Resource = {
    id: "llm-prompt/email-penjualan-otomatis",
    title: "Prompt Email Penjualan Otomatis",
    description: "Deskripsi test",
    category: "llm-prompt",
    access_level: "starter",
    teaser: "Teaser test",
    tools: ["ChatGPT"],
    topics: ["penjualan"],
    prompt_preview: "English prompt here",
    steps: ["Step 1", "Step 2"],
    tips: ["Tip 1"],
    body: "Body text here",
  };

  it("does not contain paid keys", () => {
    const view = toPublicView(fullResource);
    expect(view).not.toHaveProperty("prompt_preview");
    expect(view).not.toHaveProperty("steps");
    expect(view).not.toHaveProperty("tips");
    expect(view).not.toHaveProperty("body");
    expect(view).not.toHaveProperty("modules");
  });

  it("contains public keys", () => {
    const view = toPublicView(fullResource);
    expect(view.id).toBe(fullResource.id);
    expect(view.title).toBe(fullResource.title);
    expect(view.category).toBe(fullResource.category);
    expect(view.access_level).toBe(fullResource.access_level);
    expect(view.teaser).toBe(fullResource.teaser);
    expect(view.tools).toEqual(fullResource.tools);
    expect(view.topics).toEqual(fullResource.topics);
  });

  it("includes moduleCount for courses", () => {
    const courseResource: Resource = {
      id: "course/ai-untuk-pemula",
      title: "Kursus AI",
      description: "Deskripsi",
      category: "course",
      access_level: "pro",
      teaser: "Teaser",
      tools: ["ChatGPT"],
      topics: ["pemula"],
      modules: [
        { title: "Modul 1", sequence: 1 },
        { title: "Modul 2", sequence: 2 },
        { title: "Modul 3", sequence: 3 },
        { title: "Modul 4", sequence: 4 },
      ],
    };
    const view = toPublicView(courseResource);
    expect(view.moduleCount).toBe(4);
  });
});
