# ==============================================================================
# AIPEDIA CLI Entrypoint (Makefile)
#
# Rule: Always use this Makefile as the single entrypoint for all project tasks.
# Namespaces:
#   web-*  : Astro web application lifecycle (dev, build, preview)
#   test-* : Vitest test suites (run, watch, file)
#   ops-*  : Product manufacturing, SSOT syncing & asset processing
#   db-*   : Drizzle ORM schema & database management
# ==============================================================================
.DEFAULT_GOAL := help
SHELL := /bin/bash

# ANSI Color Formatting
CYAN   := \033[36m
GREEN  := \033[32m
YELLOW := \033[33m
DIM    := \033[2m
RESET  := \033[0m

##@ 📖 General & Help
.PHONY: help
help: ## Display this command catalog and usage instructions
	@echo -e "$(CYAN)╔══════════════════════════════════════════════════════════════════╗$(RESET)"
	@echo -e "$(CYAN)║                  AIPEDIA CLI ENTRYPOINT MATRIX                   ║$(RESET)"
	@echo -e "$(CYAN)╚══════════════════════════════════════════════════════════════════╝$(RESET)"
	@echo -e "Usage: $(GREEN)make <namespace>-<action>$(RESET)  or  $(GREEN)make <shortcut>$(RESET)\n"
	@awk 'BEGIN {FS = ":.*##"; printf "%-24s %s\n", "Target", "Description"} \
		/^[a-zA-Z0-9_-]+:.*?##/ { printf "  $(GREEN)%-22s$(RESET) %s\n", $$1, $$2 } \
		/^##@/ { printf "\n$(YELLOW)%s$(RESET)\n", substr($$0, 5) }' $(MAKEFILE_LIST)

##@ 🌐 Web Application (web-*)
.PHONY: web-dev web-build web-preview web-clean web-install
web-dev: ## Start local Astro development server on http://localhost:4321
	yarn dev

web-build: ## Build production application bundle with Cloudflare Worker adapter
	yarn build

web-preview: ## Run Astro preview (unsupported by the current Cloudflare adapter)
	yarn preview

web-clean: ## Remove build artifacts, Astro cache, and Vite caches
	rm -rf dist .astro node_modules/.vite

web-install: ## Install project dependencies via Yarn
	yarn install

##@ 🧪 Testing Suite (test-*)
.PHONY: test test-run test-watch test-file
test: test-run ## Run the full unit test suite (default testing shortcut)

test-run: ## Run all unit tests (access, auth, checkout, webhook)
	yarn test

test-watch: ## Run unit tests in interactive watch mode
	yarn vitest

test-file: ## Run a specific test file (e.g. make test-file FILE=test/checkout.test.ts)
	@if [ -z "$(FILE)" ]; then \
		echo -e "$(YELLOW)Error: Please specify FILE=<path>. Example: make test-file FILE=test/checkout.test.ts$(RESET)"; \
		exit 1; \
	fi
	yarn vitest run $(FILE)

##@ ⚙️ Operations & Manufacturing (ops-*)
.PHONY: ops-sync ops-sync-web ops-icons ops-prompts ops-build ops-content ops-member-help ops-member-grant ops-member-revoke ops-member-extend ops-member-status
ops-sync: ## Full sync: SSOT assistants.json -> web characters, CustomGPT prompts & guide
	python3 ops/scripts/manager.py generate-all

ops-sync-web: ## Sync only characters.json for Astro web UI
	python3 ops/scripts/manager.py sync-web

ops-icons: ## Compress & optimize raw specialist icons into public/character/
	python3 ops/scripts/manager.py compress-icons

ops-prompts: ## Generate Midjourney / visual AI image prompts for all 17 specialists
	python3 ops/scripts/manager.py generate-visual-prompts

ops-build: ## Compile customer deliverables (PDF guides and packaged ZIPs)
	python3 ops/scripts/builder.py all

ops-content: ## Run automated social media carousel slide and caption generator
	python3 ops/content-generator/generator.py

ops-member-help: ## Show member support operations usage
	@echo -e "Usage: make ops-member-<action> EMAIL=<email> [GRANT=<grant>] [EXPIRES=<ISO>|DAYS=<n>]\n"
	@echo -e "  $(GREEN)ops-member-grant$(RESET)   Grant an entitlement (perpetual unless EXPIRES or DAYS is set)"
	@echo -e "  $(GREEN)ops-member-revoke$(RESET)  Revoke an entitlement by grant string"
	@echo -e "  $(GREEN)ops-member-extend$(RESET)  Extend an expiring entitlement by DAYS days"
	@echo -e "  $(GREEN)ops-member-status$(RESET)  Print a member's grants + memberships as JSON"

ops-member-grant: ## Grant an entitlement to a member by email (D7 support tooling)
	npx tsx ops/member-ops-cli.ts grant --email "$(EMAIL)" --grant "$(GRANT)" $(if $(EXPIRES),--expires "$(EXPIRES)") $(if $(DAYS),--days "$(DAYS)")

ops-member-revoke: ## Revoke an entitlement from a member by email (D7 support tooling)
	npx tsx ops/member-ops-cli.ts revoke --email "$(EMAIL)" --grant "$(GRANT)"

ops-member-extend: ## Extend a member's expiring entitlement by DAYS days (D7 support tooling)
	npx tsx ops/member-ops-cli.ts extend --email "$(EMAIL)" --grant "$(GRANT)" --days "$(DAYS)"

ops-member-status: ## Print a member's entitlement + membership status as JSON (D7 support tooling)
	npx tsx ops/member-ops-cli.ts status --email "$(EMAIL)"

##@ 🗄️ Database & Drizzle ORM (db-*)
.PHONY: db-generate db-push db-studio
db-generate: ## Generate Drizzle SQL migrations based on db/schema.ts
	npx drizzle-kit generate

db-push: ## Push schema changes directly to PostgreSQL database
	npx drizzle-kit push

db-studio: ## Open local Drizzle Studio web interface for database inspection
	npx drizzle-kit studio

##@ ⚡ Fast Shortcuts (Global Aliases)
.PHONY: dev build sync clean
dev: web-dev ## Shortcut for 'make web-dev'
build: web-build ## Shortcut for 'make web-build'
sync: ops-sync ## Shortcut for 'make ops-sync'
clean: web-clean ## Shortcut for 'make web-clean'
