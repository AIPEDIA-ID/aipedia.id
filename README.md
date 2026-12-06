# aipedia.id

Website for AIPEDIA — a curated catalog of AI assistants, specialist packs, and learning resources for the Indonesian market. Built with [Astro](https://astro.build) and deployed to Cloudflare Workers.

## Stack

- **Astro 5** (static + server pages) with the Cloudflare Workers adapter
- **TypeScript** throughout
- **Tailwind CSS 4** for styling
- **Drizzle ORM** + PostgreSQL for data access
- **Vitest** for unit tests

## Requirements

- Node.js >= 22.19 (see `.nvmrc`)
- Yarn 1.x

## Getting started

```sh
make web-install   # install dependencies
make web-dev       # dev server at http://localhost:4321
```

`make help` prints the full command catalog.

## Common commands

| Command | Action |
| --- | --- |
| `make web-dev` | Start the Astro dev server on `localhost:4321` |
| `make web-build` | Production build (Cloudflare Worker adapter) |
| `make web-preview` | Preview the production build locally |
| `make test` | Run the unit test suite (Vitest) |
| `make test-file FILE=test/checkout.test.ts` | Run a single test file |
| `make ops-sync` | Sync SSOT `assistants.json` into web data + deliverables |
| `make db-*` | Database tasks (see `make help`) |

## Project structure

```
├── src/          # Astro pages, components, layouts, data modules
├── db/           # Drizzle schema and migrations
├── public/       # Static assets
├── resources/    # Web resources
├── ops/          # Product packaging, build scripts, content generator
├── _docs/        # Business SSOT: strategy, marketing, assistants.json
├── test/         # Vitest unit tests
└── Makefile      # Single CLI entrypoint (web-*, test-*, ops-*, db-*)
```

See `AGENTS.md` for architecture conventions (language rules, SSOT boundaries, Makefile entrypoint) and `.agents/INDEX.md` for the full project map.
