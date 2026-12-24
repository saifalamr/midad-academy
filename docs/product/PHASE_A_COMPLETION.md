# Phase A | Immediate feature completion

Audit baseline `9a463f52`. Keep the existing Stitch card order, headings, surfaces and navigation. Use student-scoped reads and the existing permission checks.

1. F3 — Show the active challenge title, metric, progress and link in the dashboard card. Prefer an unfinished daily challenge, then weekly. Distinguish completed, empty and failed reads. Keep a separate Game City browse action.
2. F4 — List approved owned frames, label clearing accurately and direct learners to inventory. Never imply that a sample cosmetic can be earned.
3. F1/F2 — Replace preview promises with real destinations. Distinguish missing schedules, failed loads, fixed group times, drafts and publication from individual access.
4. Verify student progress and eligibility, all role handoffs and public discovery against an isolated preview. Run API, web build, lint and type checks.

Later work from the audit includes preference unification (Phase B), assignment-specific game homework, educational content readiness, provider checks and finance decisions. No public game previews, changes to entitlement or new reward rules in this phase.

## Local verification

Completed on the feature branch. Public preview buttons now lead to the catalog. Students reach games through their dashboard. Admin store labels describe publication, while student eligibility stays server-controlled.

- 21 browser tests passed across phase-a, entry-feedback, role-workspaces and stitch-navigation. The new scenarios use controlled API responses. Challenge layout checked at 320, 768 and 1440 pixels.
- 10 isolated API tests passed covering profile ownership, games, challenges, purchases, booking, teacher assignments and admin permissions.
- ESLint, TypeScript, web and API production builds passed. No hosted content or provider state was changed or certified.
