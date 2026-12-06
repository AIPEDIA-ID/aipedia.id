import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = stripComments(read("src/styles/tokens.css"));
const ui = stripComments(read("src/styles/ui.css"));
const layouts = ["Base", "SalesLayout", "DashboardLayout"];
const sourceFiles = (directory: string): string[] =>
  readdirSync(new URL(`../${directory}/`, import.meta.url), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sourceFiles(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`],
  );

describe("UI style system", () => {
  it("loads tokens, compatibility, and active styles in cascade order", () => {
    expect(read("src/styles/index.css").match(/@import[^;]+;/g)).toEqual([
      '@import "tailwindcss";',
      '@import "./tokens.css";',
      '@import "./legacy.css";',
      '@import "./ui.css";',
    ]);
  });

  it.each(layouts)("loads the shared entry point in %s", (layout) => {
    expect(read(`src/layouts/${layout}.astro`)).toContain('import "../styles/index.css";');
  });

  it("preserves caller-controlled public themes and the workspace theme", () => {
    for (const layout of ["Base", "SalesLayout"]) {
      expect(read(`src/layouts/${layout}.astro`)).toContain("<body class={bodyClass}>");
    }
    expect(read("src/layouts/DashboardLayout.astro")).toContain("page-learnedge le-legacy-remap");
    expect(read("src/pages/index.astro")).toContain('bodyClass="page-learnedge le-legacy-remap"');
  });

  it("does not bypass the CSS entry point from Astro files", () => {
    for (const path of sourceFiles("src").filter((path) => path.endsWith(".astro"))) {
      const imports = [...read(path).matchAll(/import\s+["']([^"']+\.css)["']/g)].map((match) => match[1]);
      expect(imports.filter((path) => /styles\/(tokens|legacy|ui)\.css$/.test(path)), path).toEqual([]);
    }
  });

  it("keeps presentation declarations out of the token file", () => {
    expect(tokens).not.toMatch(
      /(?:^|[;{}])\s*(?:display|padding(?:-[\w-]+)?|margin(?:-[\w-]+)?|background(?:-[\w-]+)?|border(?:-[\w-]+)?|animation(?:-[\w-]+)?|transition(?:-[\w-]+)?)\s*:/,
    );
  });

  it("defines root design values only once", () => {
    const root = tokens.match(/:root\s*\{([\s\S]*?)\}/)?.[1];
    expect(root).toBeTruthy();
    const names = [...root!.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]);
    expect(names.length).toBe(new Set(names).size);
  });

  it("keeps scoped theme variable definitions in the token file", () => {
    expect(ui).not.toMatch(/(?:^|[;{}])\s*--[\w-]+\s*:/);
  });

  it("uses tokens rather than literal colors in active shared presentation", () => {
    expect(ui).not.toMatch(/#[a-f\d]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(|\boklch\s*\(/i);
  });

  it("resolves every active shared variable reference from the token file", () => {
    const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
    const used = new Set([...ui.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]));
    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });

  it("consumes the shared spacing, control, and motion contracts", () => {
    for (const name of [
      "--space-section", "--space-card-grid", "--space-panel", "--layout-gutter",
      "--ui-card-padding", "--ui-control-height", "--transition-feedback", "--motion-disclosure",
    ]) {
      expect(tokens).toContain(`${name}:`);
      expect(ui).toContain(`var(${name})`);
    }
  });

  it.each([
    "body.page-learnedge .section-header",
    "body.page-learnedge .section-link",
    "body.page-learnedge .pricing-card.hero-card",
  ])("keeps the shared selector %s consolidated", (selector) => {
    const selectors = [...ui.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim());
    expect(selectors.filter((value) => value === selector)).toHaveLength(1);
  });

  it("retains global reduced-motion behavior", () => {
    expect(ui).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    const reduced = ui.slice(ui.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\*,\s*\*::before,\s*\*::after/);
    expect(reduced).toContain("animation-iteration-count: 1 !important");
    expect(reduced).toContain("transition-duration: .01ms !important");
    expect(reduced).toContain("scroll-behavior: auto !important");
  });

  it("keeps Specialist examples free of colored side borders and nested decoration", () => {
    const card = read("src/components/SpecialistCard.astro");
    expect(card).not.toMatch(/border-left|linear-gradient|avatar-halo|card-glass-shine|font-style:\s*italic/);
    expect(card).toContain('class="chat-btn btn-primary"');
    expect(card).toContain('class="chat-btn secondary btn-secondary"');
    expect(card).not.toContain("var(--specialist-prompt-height)");
  });

  it("does not render a standalone character strip in the Specialist hero", () => {
    const page = read("src/pages/spesialis.astro");
    expect(page).not.toContain("data-specialist-parade");
    expect(page).not.toContain("specialist-parade-track");
    expect(page).not.toContain('<img src={assistant.image}');
  });

  it("runs Specialist cards in three alternating rows with accessible visual copies", () => {
    const page = read("src/pages/spesialis.astro");
    expect(page).toContain('[0, 1, 2].map');
    expect(page).toContain('data-direction={row === 1 ? "left" : "right"}');
    expect(page).toContain("<SpecialistCard assistant={assistant} />");
    expect(page).toContain("animation-direction: reverse");
    expect(page).toContain("specialist-cards-drift");
    expect(page).toContain('copy.setAttribute("aria-hidden", "true")');
    expect(page).toContain('copy.removeAttribute("id")');
    expect(page).toContain("child.tabIndex = -1");
    expect(page).toContain('carousel.dataset.paused = String(paused)');
    expect(page).toContain('animation-play-state: paused');
    expect(page).toContain('prefers-reduced-motion: reduce');
    expect(page).toContain('[data-carousel-copy] { display: none; }');
    expect(page).toContain("activeFilter === \"all\" || slide.dataset.category === activeFilter");
    expect(page).toContain("new ResizeObserver");
    expect(tokens).toContain("--specialist-carousel-card-width:");
  });

  it("shares newsletter presentation between the footer and articles", () => {
    const footer = read("src/components/Footer.astro");
    const article = read("src/pages/news/[slug].astro");
    expect(footer).toContain('import Newsletter from "./Newsletter.astro"');
    expect(article).toContain('import Newsletter from "../../components/Newsletter.astro"');
    expect(footer).not.toContain("newsletter-input-group");
    expect(footer).not.toContain("localStorage");
    expect(article).not.toContain("in-article-form");
    expect(article).not.toContain("alert(");
  });

  it("gives newsletter fields explicit contrast and a shared type hierarchy", () => {
    const newsletter = read("src/components/Newsletter.astro");
    for (const name of ["--type-card-title", "--type-body", "--type-small", "--leading-heading", "--leading-body", "--ui-field-background", "--ui-field-foreground"]) {
      expect(newsletter).toContain(`var(${name})`);
      expect(tokens).toContain(`${name}:`);
    }
    expect(newsletter).toContain('for={`${id}-email`}');
    expect(newsletter).not.toContain("!important");
    expect(newsletter).toContain("grid-template-columns: minmax(0, 1fr) auto");
  });

  it("does not claim subscription success without a newsletter delivery service", () => {
    const newsletter = read("src/components/Newsletter.astro");
    expect(newsletter).toContain("Pendaftaran email belum tersedia.");
    expect(newsletter.match(/\bdisabled\b/g)?.length).toBeGreaterThanOrEqual(2);
    expect(newsletter).not.toMatch(/localStorage|innerHTML|alert\(|setTimeout/);
  });

  it("reuses public links for the mobile disclosure", () => {
    const navbar = read("src/components/nav/Navbar.astro");
    expect(navbar.match(/<NavLinks\b/g)).toHaveLength(2);
    expect(navbar).toContain('class="mobile-public-menu md:hidden"');
    expect(navbar).toContain('event.key !== "Escape"');
  });

  it("consumes shared control metrics instead of sizing active navigation differently", () => {
    for (const name of ["--ui-control-padding-block", "--ui-control-padding-inline", "--ui-control-font-size", "--ui-control-radius", "--ui-nav-padding"]) {
      expect(tokens).toContain(`${name}:`);
      expect(ui).toContain(`var(${name})`);
    }
  });

  it("keeps compatibility styles frozen outside an explicit migration", () => {
    const css = stripComments(read("src/styles/legacy.css")).replace(/\r\n/g, "\n").trim();
    expect(createHash("sha256").update(css).digest("hex")).toBe(
      "808c25886aa47356382ee4f22ac866e9932b3dce0419565018273778bcb0458a",
    );
  });
});
