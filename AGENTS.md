# Medad engineering instructions

Use the **minimum context, analysis, tools, and verification** needed to complete a task safely. Start with the working tree, relevant GitHub head, and existing project memory; check live Vercel and Render deployments when the task affects release or hosted behavior. `staging` is the canonical development baseline. The older default `main` is not the application baseline. Preserve uncommitted work, use short-lived `feature/`, `fix/`, `refactor/`, `test/`, `chore/`, or `hotfix/` branches only when needed, and avoid redundant branches or PRs.

## Work by risk

- Simple change: **Inspect → Implement → Verify**. Medium change: **Inspect → Plan → Implement → Review → Test**. Complex or high-risk change: assess impact and dependencies, plan, then verify comprehensively. Document and integrate meaningful work after the appropriate checks; do not impose a full audit on a routine edit.
- Read the relevant existing files, components, dependencies, and documentation. Reuse prior findings unless the underlying code or service changed. Avoid repository-wide searches, repeated infrastructure checks, and loading entire documentation directories without a task-specific reason.
- Reuse existing components, utilities, and services. Preserve working features and fixes; do not change unrelated files, add unnecessary dependencies, duplicate implementations, or refactor beyond scope. Keep changes small, focused, and reversible. Stop when the requested acceptance criteria are met.
- Run targeted tests first, including affected functionality and dependencies. Use CI evidence for the **same revision** when applicable. Run the full regression suite for integration milestones, significant or high-risk changes, and release preparation. Never weaken, remove, or skip required tests to save time. Report failures and never claim an unexecuted check passed.

## Application and release safeguards

- Preserve the Arabic RTL identity, logo, font, colors, glass surfaces, responsive layouts, and role journeys. For UI changes, inspect the affected screen and relevant design guidance before editing.
- Respect Next.js web, Fastify API, Prisma/PostgreSQL, and LiveKit boundaries. Keep API, media, and cross-family authorization checks; hidden controls alone do not enforce permission. Protect database records and avoid unnecessary schema changes. Add a focused regression test for a reproduced bug.
- Distinguish local fixtures, hosted TEST, and human acceptance. Record frontend and backend SHAs separately, migration state, and test evidence for release candidates. Do not treat a branch name or a passing local test as deployment proof.
- Execute routine edits, tests, commits, and review PRs autonomously. Obtain separate approval before deleting branches, changing `main` or branch protection, changing live deployment configuration or replacing TEST, modifying a hosted database, or releasing to client production. Never deploy to production without approval.

## Project memory and skills

- Update existing documentation and Issues incrementally for meaningful architecture decisions, implementation, infrastructure changes, unresolved work, and verified completion. Do not regenerate accurate documents. Keep records concise and actionable; track completed work and branch cleanup candidates. Routine reports need only changes, relevant files, verification, and blockers; give detail for complex tasks or when requested.
- `README.md` covers architecture and Git workflow; `docs/render-preview.md` covers TEST and rollback; `docs/ui-journey-checklist.md` covers role journeys and human acceptance; `docs/HANDOVER.md` is dated history, not live status. GitHub Issues track active work. Do not mark an issue complete without evidence.
- For page hierarchy and navigation, read `.agents/skills/information-architect/SKILL.md`; for flows, `ux-flow-audit`; for responsive, accessibility, and RTL review, `uxui-audit` and `auditing-ux`. `ui-consistency-audit` can scan `apps/web/src`. Read a skill before using it and inspect optional scripts before running them. Sources and licenses are in `.agents/skills/SOURCES.md`. Skills never override product design, permissions, or task scope.

## MIDAD redesign governance

- Start redesign work from the latest remote `staging` commit on a dedicated working branch. Preserve the functioning platform and its authentication, authorization, data integrity, security, and integrations.
- Use `docs/product/PRODUCT_REQUIREMENTS.md` for approved functional scope and open decisions, `docs/product/FEATURE_MAPPING.md` as a provisional inventory to verify against the actual code incrementally, and `docs/product/IMPLEMENTATION_ROADMAP.md` for proposed phase order and gates. Do not infer unresolved business rules from mockups or treat the preliminary mapping as verified code evidence.
- Keep the original Stitch Markdown references under `design/stitch/`. Use `design/stitch/DESIGN.md`, `VISUAL_CONTRACT.md`, and `HANDOFF.md` there with the supplied Stitch HTML, CSS, and images as the approved visual reference. The repository-root `DESIGN.md` is an unrelated Apple design analysis, not the MIDAD redesign specification.
- Implement only phases whose reference screens and assets have been supplied and approved. Use `design/stitch/ASSET_MAP.md` for image selection and `design/stitch/SCREEN_MAP.md` for screen identity; never guess mappings or generate replacement images without approval. Flag missing or ambiguous references before implementation.
- Convert approved reference screens into maintainable React/Next.js components, preserve existing features, and complete approved new behavior across the necessary layers. Do not leave fake interactions or hardcoded business data.
- For each phase, map relevant functionality and dependencies, run targeted functional checks, compare screenshots at matching viewport sizes, correct discrepancies, and report unavoidable visual deviations for approval. Wait for explicit approval before starting the next phase.
