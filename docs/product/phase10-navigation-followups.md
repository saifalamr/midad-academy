# Phase 10 cross-role navigation correction

Normal navigation from the Stitch admin, teacher, student, and parent surfaces now stays on the redesigned routes. The underlying API permissions remain unchanged. No database or infrastructure change was needed.

| Role | Legacy entry point | Current destination or action |
| --- | --- | --- |
| Admin | `/admin/legacy?section=courses`, `/admin?section=courses` | `/admin?screen=course-builder` for creation; legacy query resolves to `/admin?screen=courses` content |
| Admin | `/academy?view=schedule`, `applications`, `skills` | `/admin?screen=scheduling`, `applications`, `placement` |
| Admin | legacy student-family editor | family-link dialog on `/admin?screen=student-profile&id=…`, using the existing audited API |
| Admin | `/admin/sessions/…/details` | `/admin?screen=scheduling&sessionId=…` with selected session details and scheduling actions |
| Admin | `/account` | account settings and password dialogs on `/admin?screen=security`; changing a password revokes sessions and returns to login |
| Teacher | `/placement/manage`, `/courses/…/content` | `/teacher/placement`, course-filtered `/teacher/library` |
| Teacher | legacy session materials and writing | Stitch content library at `/teacher/sessions/…/materials`; Stitch teacher shell at `/teacher/sessions/…/writing` and `/teacher/writing/…` preserving writing creation/review; the classroom add-exercise action uses the same route |
| Student | `/courses/…/lessons`, `/student/homework/legacy` | `/student/lessons/…`, `/student/courses/…`, `/student/homework` |
| Student | `/account` | account name and password settings within `/student/profile` |
| Parent | `/academy?view=schedule`, `requests`, `applications` | `/parent/calendar`, `/parent/support`, `/parent/subscriptions` |
| Parent | `/sessions/…`, `/parent/workspace/homework` | selected lesson on `/parent/calendar?sessionId=…`, `/parent/homework`; live lessons open `/parent/observation` first |

The student Stitch lesson view now handles approved materials without a quiz and completes them through the existing authenticated learning API. The server still decides entitlement and rewards. Parent calendar and admin scheduling use actual session IDs to retain nested page context.

Verification: static route contract 2/2 passed; browser navigation journeys 5/5 passed at 390px, covering all four roles, nested pages, family linking, student material completion, and cross-role redirects. Web TypeScript and production build passed. Browser tests use controlled API fixtures, so hosted data and LiveKit observation require separate acceptance.

Archived direct URLs remain for backward compatibility and unique historical workflows, but current role menus and contextual links no longer open them. The teacher writing editor still uses its existing activity controls inside the Stitch teacher shell because no separate Stitch reference was supplied for that editor. Complete English copy and hosted visual acceptance for that nested tool remain follow-ups.
