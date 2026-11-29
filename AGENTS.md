# Medad engineering instructions

Follow **Inspect → Plan → Implement → Review → Test → Document → Integrate**. Start by checking GitHub heads, the active Vercel deployment, and the active Render deployment. `main` is an older production branch and is not the application baseline. Use `staging` as the canonical integrated development branch; create short-lived `feature/`, `fix/`, `refactor/`, `test/`, `chore/`, or `hotfix/` branches from its verified head. Check the working tree and preserve existing changes before editing. Do not create duplicate implementations or dependencies without a demonstrated need.

## Application contract

- Preserve the Arabic RTL identity, logo, font, colors, glass surfaces, responsive behavior, and existing user journeys. Read `DESIGN.md` and inspect the deployed screen before UI work.
- Keep Next.js web, Fastify API, Prisma/PostgreSQL, and LiveKit boundaries intact. Never infer authorization from hidden UI controls: retain API, media, and cross-family checks. Avoid unnecessary schema changes and protect existing records.
- Keep changes focused and reversible. Add a regression test for a reproduced bug. Distinguish local fixtures, hosted TEST observations, and human acceptance. Do not claim a journey passed when it was not executed.
- Update the relevant existing documentation and issue when implementation or infrastructure changes. Record frontend and backend SHAs separately, migration state, and test evidence for release candidates.
- Routine branches, commits, PRs, tests, and TEST preparation do not need extra approval. Obtain separate approval before deleting branches, changing `main`, branch protection, live deployment configuration or TEST deployment, modifying a database, or releasing to client production.

## Source of truth

- `README.md`: architecture, local setup, branch and release model.
- `docs/render-preview.md`: current TEST services, checks, backup and rollback procedure.
- `docs/ui-journey-checklist.md`: critical role journeys and pending human acceptance.
- `docs/HANDOVER.md`: dated verification and release history; historical entries are not current status.
- GitHub Issues: active tasks, bugs, acceptance criteria, and evidence. Do not mark an issue complete without verification.

## Frontend organization skills

For page hierarchy and navigation, read `.agents/skills/information-architect/SKILL.md`. For workflow simplification, use `ux-flow-audit`. For rendered responsive, accessibility, and RTL review, use `uxui-audit` and `auditing-ux`; `ui-consistency-audit` can scan `apps/web/src`. Read each skill before using it and inspect optional scripts before running them. The pinned sources and license notes are in `.agents/skills/SOURCES.md`. Skills never override the application's design, permissions, or the task scope.
