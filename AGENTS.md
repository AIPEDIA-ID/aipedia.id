# Agent Rules & Guidelines (aipedia.id)

## 1. Architecture Separation
- **Web App**: Root files, `src/`, `resources/`, `db/`, `public/`.
- **Business SSOT**: `_docs/` is the sole Single Source of Truth for strategy, marketing, and the database (`database/assistants.json`).
- **Operations & Manufacturing**: `ops/` centralizes product packaging, build scripts, and the content generator.

## 2. Language Convention
- **Mandatory English**: All code, code comments, docstrings, variable/type naming, developer docs, and tests located **outside** of `_docs/` and `ops/` **must be written in English**.
- **Indonesian Allowed**:
  - `_docs/`: Business strategies, market research, and task tracking for the Indonesian market.
  - `ops/`: Customer deliverables for Indonesian buyers (CustomGPT instructions, buyer guides) and marketing content generators for Indonesian social media.
  - User-facing UI copy on `aipedia.id` meant for Indonesian visitors.

## 3. Architecture & Knowledge Index
- For the complete project map, directory purposes, Apple HIG design tokens, and CLI automation commands, refer to `.agents/INDEX.md`.

## 4. Single Entrypoint Convention (Makefile)
- Always treat `Makefile` as the primary CLI entrypoint for all actions. Use namespaced targets: `web-*` (frontend/build), `test-*` (testing), `ops-*` (SSOT/manufacturing), and `db-*` (database). Run `make help` to inspect available targets.

## 5. Shared Artwork
- Use `src/components/AppArtwork.astro` for catalog, product, resource, and news thumbnails. It replaces legacy robot artwork at render time while preserving custom images and source metadata. Dedicated specialist pages retain their character avatars.
- Artwork palette, geometry, shared control sizing, and public UI refinements live in `src/styles/tokens.css`.
- Public multi-section wrappers use `page-stack` to avoid stacked section margins. Layout gutters, panel padding, grid gaps, and motion durations are defined in `tokens.css`; reuse these tokens instead of per-page numeric spacing. Respect the global reduced-motion policy and retain functional disclosure feedback.

## 6. Development Login & Verification
- During `make web-dev`, open `/dev/login` and submit the demo login form to access member pages without OAuth or a database. The page compiles to a 404 response in production; mock sessions and endpoints remain production-disabled.
- The current Cloudflare adapter does not support `astro preview`, so `make web-preview` cannot currently serve production output. Do not interpret a successful dev-server check as a production-runtime check.

