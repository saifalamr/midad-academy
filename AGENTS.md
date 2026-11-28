# Medad frontend organization

Use the repository skills in `.agents/skills/` when a task concerns page structure or UX. Read a skill's `SKILL.md` before applying it, then open only the supporting references needed for the task.

- `information-architect`: organize routes, navigation, labels, role-based wayfinding, and page hierarchy.
- `ux-flow-audit`: simplify the reading order, actions, feedback, and recovery within a page or multi-step journey.
- `uxui-audit` or `auditing-ux`: review rendered screens, responsive states, accessibility, Arabic copy, and RTL behavior; tie findings to observed evidence.
- `ui-consistency-audit`: find visual and interaction drift after a focused redesign. Pass `apps/web/src` to its scanner in this monorepo.
- `impeccable`: refine layout, component hierarchy, spacing, and responsive behavior within the approved Medad design. Use its local `.agents/skills/impeccable/` paths; disable its optional update check with `IMPECCABLE_NO_UPDATE_CHECK=1` when running `context.mjs`.

Preserve Medad's existing identity, colors, typography, logo, Arabic RTL direction, business logic, and role permissions. Read `DESIGN.md` and inspect the current deployed screen before proposing UI changes. Apply one screen or flow at a time, and test the affected viewports and interactions. A skill does not authorize a new feature, permission change, deployment, or automatic hook. Do not run bundled live servers, hooks, image generation, or scripts that send data externally unless the task needs them and their behavior has been reviewed.

Source commits, license notes, dependencies, and security caveats are recorded in `.agents/skills/SOURCES.md`.
