import { describe, it, expect } from "vitest";
import { assistants } from "../src/data/assistants";
import {
  specialistPages,
  specialistPageSchema,
  resolveSpecialistPageCopy,
  deriveSpecialistPageCopy,
  getSpecialistPageCopy,
  DEFAULT_FAQS,
} from "../src/data/specialist-pages";
import { parseAssistantPrice } from "../src/lib/data";

// The SSOT is the source of truth for which specialists exist.
const ssotIds = assistants.map((a) => a.id);

describe("specialist-pages copy data", () => {
  it("every SSOT specialist resolves to valid copy (custom or derived)", () => {
    for (const assistant of assistants) {
      const copy = resolveSpecialistPageCopy(assistant);
      const result = specialistPageSchema.safeParse(copy);
      expect(result.success, `invalid copy for "${assistant.id}": ${JSON.stringify(result.error?.issues)}`).toBe(true);
    }
  });

  it("no custom copy entry references an id outside the SSOT", () => {
    const orphans = specialistPages.filter((p) => !ssotIds.includes(p.id));
    expect(orphans.map((p) => p.id)).toEqual([]);
  });

  it("custom copy ids are unique", () => {
    const ids = specialistPages.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("custom entries exist for the legacy hardcoded pages", () => {
    // /mita and /teja must keep their rich, faithful sales copy.
    expect(getSpecialistPageCopy("mita")).toBeDefined();
    expect(getSpecialistPageCopy("teja")).toBeDefined();
  });

  it("derived copy uses only SSOT fields — no fabricated capability claims", () => {
    const assistant = assistants.find((a) => !getSpecialistPageCopy(a.id))!;
    const copy = deriveSpecialistPageCopy(assistant);
    // The derived page must not carry rich sections that make product claims.
    expect(copy.problemsSection).toBeUndefined();
    expect(copy.comparison).toBeUndefined();
    expect(copy.capabilitiesSection).toBeUndefined();
    expect(copy.platformsSection).toBeUndefined();
    // But it must carry the essentials derived from the SSOT.
    expect(copy.metaTitle).toContain(assistant.name);
    expect(copy.hero.description).toBe(assistant.description);
    expect(copy.pricing.singleName).toContain(assistant.name);
  });
});

describe("specialist page pricing parity", () => {
  it("every SSOT price parses via the central parser (checkout parity)", () => {
    for (const assistant of assistants) {
      expect(() => parseAssistantPrice(assistant.price)).not.toThrow();
    }
  });

  it("legacy specialists price at 86k -> 86000 like checkout", () => {
    for (const id of ["mita", "teja"]) {
      const assistant = assistants.find((a) => a.id === id)!;
      expect(parseAssistantPrice(assistant.price)).toBe(86000);
    }
  });

  it("display formatting matches the parsed SSOT price", () => {
    for (const assistant of assistants) {
      const price = parseAssistantPrice(assistant.price);
      const formatted = `Rp${price.toLocaleString("id-ID")}`;
      expect(formatted).toBe("Rp86.000");
    }
  });
});

describe("generic FAQ fallback", () => {
  it("derived specialists get the truthful generic FAQ set", () => {
    const assistant = assistants.find((a) => !getSpecialistPageCopy(a.id))!;
    const copy = resolveSpecialistPageCopy(assistant);
    expect(copy.faqs).toEqual(DEFAULT_FAQS);
  });

  it("custom entries override the FAQ fallback", () => {
    const mita = assistants.find((a) => a.id === "mita")!;
    const copy = resolveSpecialistPageCopy(mita);
    expect(copy.faqs).not.toEqual(DEFAULT_FAQS);
    expect(copy.faqHeader).toBe("Pertanyaan Seputar Mita");
  });
});
