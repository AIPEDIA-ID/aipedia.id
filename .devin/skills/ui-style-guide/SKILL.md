---
name: ui-style-guide
description: Implement, refactor, or review AIPEDIA UI using its centralized tokens, shared components, and canonical style guide. Use for page updates, spacing, typography, cards, controls, artwork, motion, responsive behavior, or UI consistency work.
---

# AIPEDIA UI Update

1. Read root `AGENTS.md` and `_docs/STYLE_GUIDE.md` before editing. The guide is authoritative for UI decisions, ownership, verification, and the reusable update prompt; do not copy its specification into this skill.
2. Read the existing diff and relevant source files. Identify which token, shared rule, layout, or component owns the requested change and which consumers might be affected.
3. Follow the guide's update playbook and acceptance checklist. Keep compatibility code frozen unless the user explicitly requests a migration. Do not turn a UI update into a framework, business-logic, or authentication rewrite.
4. Run the guide's relevant automated and browser checks. Report the shared sources changed, checks actually performed, and remaining limitations. Do not claim full visual coverage from static tests or overflow measurements alone.

When the request is underspecified, use the reusable prompt in section 8 of the guide to identify the scope and acceptance criteria. Ask only for decisions that cannot be resolved from the repository and user context.
