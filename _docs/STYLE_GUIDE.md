# AIPEDIA UI Style Guide & Update Playbook

This is the canonical UI implementation guide for public pages, sales pages, and the member workspace. Root `AGENTS.md` links here; the `/ui-style-guide` skill reads this document rather than maintaining another design specification.

## 1. Sources of truth

| Concern | Authoritative location |
| --- | --- |
| Design values, Tailwind mappings, scoped theme aliases | `src/styles/tokens.css` |
| Global CSS entry point and cascade order | `src/styles/index.css` |
| Active shared presentation and reduced-motion policy | `src/styles/ui.css` |
| Compatibility styles for existing markup | `src/styles/legacy.css` |
| Reusable markup, variants, and component behavior | `src/components/` |
| Page shell, gutters, navigation, and theme opt-in | `src/layouts/` |
| Product definitions and pricing | `_docs/database/assistants.json` and existing product data sources |
| UI architecture regression checks | `test/ui-system.test.ts` |

Read numeric values from the token file. Do not maintain a second palette or spacing scale in documentation, prompts, page styles, or JavaScript.

`index.css` imports Tailwind, tokens, compatibility styles, then active UI styles. All three shared layouts import this entry point. Do not import individual global stylesheets from pages or components, reorder these imports, or introduce cascade layers casually: Astro's scoped selectors and the existing unlayered rules make order and specificity significant.

`legacy.css` is compatibility code, not a pattern library. Its styles remain loaded because existing controls and components still depend on them. Historical ABM, tactile/glass, blue/gold, and landing-only comments describe earlier iterations, not the current visual direction. The legacy fingerprint test freezes its declarations; change it only as an explicit migration with consumer review, browser checks, and an explained test update. Do not update the fingerprint merely to silence a failure.

## 2. Visual direction

Use the LearnEdge-inspired neutral canvas, readable ink text, whitespace, white surfaces, thin borders, restrained shadows, and simple app artwork. Public and member pages share a visual language without forcing identical content layouts.

Do not introduce ornamental `//` prefixes, terminal-style labels, decorative numbering, stabilo/highlighter headings, glows, shine layers, background blobs, textured pseudo-elements, full-card gradients, excessive pills, repeated pulses, or continuous marquees. A badge must convey useful status, access, or category information. A color accent must have a clear purpose.

The explicitly requested exception is the Specialist directory's three rows of running cards: right, left, right. Animate the complete cards, not a separate character strip. Keep this animation scoped to that page, with a pause/resume control, hover/focus pause, and a manually scrollable static reduced-motion/no-JavaScript alternative. Visual copies must have no duplicate IDs or keyboard tab stops and must be hidden from assistive technology; canonical cards remain accessible. Rebuild the rows when filtering or resizing so every row stays filled. Specialist prompt examples are plain text, without colored side borders, nested panels, italic styling, or fixed example heights.

Apple/HIG references can inform hierarchy and accessibility; they do not override this project's restrained web styling or authorize adding Liquid Glass decoration. Preserve meaningful Specialist character artwork.

## 3. Where a change belongs

1. **A shared design value changes:** update or add a semantic token in `tokens.css`, then check its consumers. Keep root defaults and scoped aliases together there.
2. **A presentation pattern repeats across unrelated components:** update the existing rule in `ui.css`. Consolidate the old rule; do not append another specificity patch at the bottom.
3. **Markup or behavior repeats:** reuse or extend a component. Prefer a small explicit prop/variant to duplicated markup or another page-specific override.
4. **The geometry is genuinely unique:** keep scoped CSS beside the component/page, consuming shared tokens. Local grid tracks, aspect ratios, and content-specific sizing are valid exceptions; a local color palette or section-spacing scale is not.
5. **A legacy selector needs removal:** trace actual and dynamically constructed classes before deleting it. A text search alone does not prove a class is unused; for example, component variants can construct class names.

Do not merge domain components solely because they look similar. Catalog, product, folder, and learning-resource cards have different data and access contracts. Share the visual contract without creating a large conditional "universal card."

Avoid new `!important`, broad global selectors, inline visual constants, and styling by IDs. Existing compatibility rules are not permission to add more. Never hide overflow to conceal a broken layout.

## 4. Token and layout vocabulary

| Purpose | Use |
| --- | --- |
| Canvas, primary text, muted text | `--le-canvas`, `--le-ink`, `--le-muted` |
| Surfaces and borders | `--card`, `--le-surface-hover`, `--le-hairline`, `--le-hairline-strong` |
| Containers and gutters | `--layout-width`, `--layout-width-wide`, `--layout-gutter`, `--layout-page-top` |
| Section rhythm and heading separation | `--space-section`, `--space-section-heading`, `--space-page-bottom` |
| Component gaps, card grids, larger layouts | `--space-1` through `--space-6`, `--space-card-grid`, `--space-layout-gap` |
| Card/panel padding | `--ui-card-padding`, `--space-panel` |
| Type hierarchy | `--type-page-title`, `--type-section-title`, `--type-card-title`, `--type-body`, `--type-meta` |
| Shape and depth | `--le-card-radius`, `--radius-*`, `--le-card-shadow`, `--ui-*-shadow` |
| Controls and motion | `--ui-control-height`, `--ui-control-radius`, `--transition-feedback`, `--motion-disclosure` |
| Artwork | `--artwork-*` |

The `le` prefix and `le-legacy-remap` class are historical names, not homepage-only APIs. Public and sales pages opt in by passing `bodyClass="page-learnedge le-legacy-remap"` to `Base.astro` or `SalesLayout.astro`; those layouts forward the class rather than adding a default theme. `DashboardLayout.astro` sets the workspace theme directly. Preserve these contracts rather than adding a new theme per route.

- `Base.astro` owns `.app-main` and its gutters. Do not nest another padded main container inside it.
- Public multi-section content uses `.page-stack`; its direct children do not add section margins. Do not stack wrapper padding, section padding, and section margins for the same separation.
- Member pages use `.workspace-content`, `.workspace-section-heading`, and `.workspace-actions`. Their layout rhythm is defined centrally; do not replace it with arbitrary marketing-page spacing.
- Use one semantic H1 per page and real heading levels. Muted copy must remain readable; do not use metadata/caption sizing for body paragraphs.
- Keep cards structurally simple. Use neutral surfaces, hairlines, the shared radius, and shared padding; communicate interactive state with color/border feedback rather than movement.
- Buttons and form controls consume the shared control-size, type, padding, and radius tokens. Navigation uses the same minimum control height, with a stable border in both inactive and active states so selection never shifts its geometry. Icon-only actions need an accessible name; links navigate and buttons perform actions. Preserve disabled, active, loading, and empty states.
- Mobile public navigation reuses `NavLinks.astro` through a native disclosure instead of maintaining a second link list. Account menus support arrow/Home/End navigation, Escape focus restoration, and closing when focus leaves.

## 5. Reuse these components first

| Pattern | Existing implementation |
| --- | --- |
| Section title and optional action | `src/components/SectionHeading.astro` (`title`, `level`, `actionLabel`, `actionHref`) |
| FAQ disclosure | `src/components/FaqItem.astro` (`q`, `a` or a slot, optional `open`) |
| General catalog/product/resource/news artwork | `src/components/AppArtwork.astro` (`src`, `alt`, standard image attributes) |
| Shared icons | `src/components/Icon.astro` |
| Newsletter surface, form, and availability | `src/components/Newsletter.astro` (`id`, `tone`) |
| Catalog and product cards | `src/components/CatalogCard.astro`, `src/components/ProductCard.astro` |
| Learning-resource variants | `src/components/cards/CourseCard.astro`, `StandardCard.astro`, `PromptImageCard.astro` |
| Specialist presentation | `src/components/SpecialistCard.astro`, `SpecialistSalesPage.astro` |
| Library folders | `src/components/FolderCard.astro` |
| Platform directory and pagination | `src/components/PlatformGrid.astro`, `Pagination.astro` |
| Public/sales/member shells | `src/layouts/Base.astro`, `SalesLayout.astro`, `DashboardLayout.astro` |

Read the component's current props and consumers before modifying it. For example, `SectionHeading` does not accept a description prop: do not invent one in a caller and silently lose content.

`AppArtwork` replaces legacy fallback/robot thumbnails at render time and preserves custom images. Dedicated Specialist pages keep their character avatars. Do not rewrite product metadata or replace all images indiscriminately. Decorative artwork uses an empty alt; meaningful artwork needs useful alternative text.

Newsletter typography uses `--type-card-title` for its heading, `--type-body` for copy and email entry, and `--type-small` for labels, buttons, and supporting text. Use the shared leading tokens rather than local font-size/line-height pairs. The footer's supporting text and links use the same small-text scale. Fields own their foreground/background through `--ui-field-*`; never inherit inverse footer text into a light input. The shared newsletter component renders an explicit unavailable state with disabled controls until a real delivery service is connected; do not replace it with local storage, alerts, or simulated success. Each instance needs a unique `id` for its label and explanatory text.

## 6. Responsive behavior, motion, and accessibility

- Prefer intrinsic grids such as `minmax(min(100%, ...), 1fr)` and shrinking flex/grid children. Use `min-width: 0`, wrapping actions, and appropriate text wrapping for long headings, URLs, and emails.
- Reuse existing breakpoint families. Shared mobile navigation changes at the existing 768px boundary; narrower control adjustments and the workspace tablet layout have their own rules. Keep CSS and JavaScript media queries aligned instead of inventing nearly identical breakpoints.
- Preserve mobile bottom-navigation and safe-area clearance. Check fixed headers, sidebars, dialogs, pagination, and article content separately; checking only document width is insufficient.
- Use `--transition-feedback` for short interaction feedback and `--motion-disclosure` for disclosure/chevron motion. Do not add hover lifts, thumbnail zoom, repeated pulses, `transition: all`, or animation libraries for decoration.
- Global reduced-motion behavior lives in `ui.css`. New functional animations must also remain usable with reduced motion; never override the user's preference locally.
- Preserve visible keyboard focus, native disclosure semantics, meaningful labels, `aria-current` for navigation, and sufficient text contrast. Do not remove an outline without a visible replacement.
- The mobile workspace sidebar must retain dialog semantics, focus transfer/trapping, Escape dismissal, focus restoration, backdrop behavior, and scroll locking. Navigation must remain usable after a breakpoint change.

## 7. Development review and definition of done

Use the Makefile as the command entry point:

```sh
make test-file FILE=test/ui-system.test.ts
make test-run
make web-build
git diff --check
```

`make web-dev` starts local development. Open `/dev/login` to review member pages without OAuth/database access. Mock login pages, tokens, and endpoints must remain production-disabled; preserve safe local redirects and fail-closed production guards. A development browser check does not verify production runtime behavior.

The Cloudflare adapter currently does not support `make web-preview`. Do not report that command as a successful preview or quietly change the deployment adapter to make it work.

For each UI update:

- [ ] Inspect the existing diff and affected component consumers; preserve unrelated/staged work.
- [ ] Fix the owning token, shared rule, or component instead of layering page-specific patches.
- [ ] Check representative affected public and member routes at 320px, 768px, and 1440px, including long content and empty/locked states where relevant.
- [ ] Visually inspect spacing, hierarchy, borders, controls, and hover/focus/active states; do not equate "no overflow" with "looks correct."
- [ ] Exercise relevant FAQ, filter, pagination, search, and mobile-menu behavior using keyboard as well as pointer input.
- [ ] Check reduced motion and safe-area/navigation clearance when interactions or layouts change.
- [ ] Run the checks above; report failures, skipped tests, existing warnings, and unverified areas honestly.
- [ ] Update this guide only when the design contract or ownership changes. Numeric design adjustments belong in the token file, not a copied table here.

The static UI tests enforce architectural boundaries and selected shared contracts. They are not a CSS linter, visual-regression suite, accessibility audit, or substitute for browser review.

## 8. Reusable update prompt

Use this prompt with any coding agent; replace the bracketed fields:

```text
Update AIPEDIA UI: [feature or issue].
Affected routes/components: [scope].
Acceptance criteria: [expected behavior and visual outcome].

Read AGENTS.md and _docs/STYLE_GUIDE.md first. Inspect the existing diff,
tokens, shared rules, layouts, and component consumers before editing.
Apply the guide's ownership rules: values in tokens.css, repeated shared
presentation in ui.css, reusable markup/behavior in components. Keep
legacy.css frozen unless this is an explicitly reviewed migration.

Reuse the established neutral LearnEdge-inspired system. Do not introduce
new decorative effects or page-specific palettes/spacing scales. Preserve
Specialist avatars, custom images, accessibility, route/data contracts,
and production-disabled mock authentication.

Implement the smallest coherent shared change. Verify affected public
and member views at the guide's widths, relevant keyboard interactions,
and reduced motion. Run the guide's verification commands. Report changed
sources of truth, checks actually performed, and any remaining limitations.
```
