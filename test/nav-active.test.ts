import { describe, it, expect } from "vitest";
import { isNavActive } from "../src/components/nav/active";

describe("isNavActive", () => {
  it("activates Spesialis on the index and detail routes", () => {
    expect(isNavActive("/spesialis", "/spesialis")).toBe(true);
    expect(isNavActive("/spesialis", "/spesialis/mita")).toBe(true);
    expect(isNavActive("/spesialis", "/spesialis/teja")).toBe(true);
  });

  it("keeps Spesialis inactive elsewhere", () => {
    expect(isNavActive("/spesialis", "/catalog")).toBe(false);
    expect(isNavActive("/spesialis", "/products/starter-pack-prompt")).toBe(false);
    expect(isNavActive("/spesialis", "/")).toBe(false);
    // Prefix must not bleed into sibling paths (e.g. a hypothetical /spesialisx).
    expect(isNavActive("/spesialis", "/spesialisx")).toBe(false);
  });

  it("keeps the Katalog active-state across /catalog and /products", () => {
    expect(isNavActive("/catalog", "/catalog")).toBe(true);
    expect(isNavActive("/catalog", "/products/bundle-all-access")).toBe(true);
    expect(isNavActive("/catalog", "/spesialis/mita")).toBe(false);
  });

  it("activates Updates on news detail pages", () => {
    expect(isNavActive("/news", "/news")).toBe(true);
    expect(isNavActive("/news", "/news/some-post")).toBe(true);
  });

  it("uses exact-or-slash fallback for plain routes", () => {
    expect(isNavActive("/tools", "/tools")).toBe(true);
    expect(isNavActive("/tools", "/tools/extra")).toBe(true);
    expect(isNavActive("/tools", "/toolsx")).toBe(false);
  });
});
