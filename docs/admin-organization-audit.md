# Admin organization audit

Baseline: `fix/client-ready` at `2b30f66467759565b19d465f0e77f8a34a34b360` (TEST frontend and API at the start of this work). Scope: admin information architecture and frontend organization. No schema, permission, or API contract changes.

## Method

Read the installed Information Architect, UX Flow Audit, UX/UI Audit, Auditing UX, UI Consistency Audit, and Impeccable skills from `.agents/skills` in the companion worktree. Inventoried routes and actions in source; captured the rendered local admin interface before editing at 320, 390, 430, 768, 1024, 1280, 1440, and 1920 px. Audited information scent, first task, control density, RTL navigation, action hierarchy, and progressive disclosure. Local preview uses seeded fixture data; it is not hosted TEST evidence.

## Route and action inventory

| Area                                                              | Route                                   | Existing administrative actions                                                                                                                                                                                                              |
| ----------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview, people, courses                                         | `/admin`                                | Review live counts; create teacher/student/course; link a child to a parent; assign teacher and edit course; enroll or remove a student; schedule or cancel a session; open curriculum, materials, homework, attendance, or live monitoring. |
| Enrollment, service requests, schedule, assessment, policy, audit | `/academy`                              | Approve/waitlist/decline enrollment; record payment; reply to family requests; inspect sessions; review/add/update skills; publish policy; inspect audit trail and notices.                                                                  |
| Curriculum directory                                              | `/courses`                              | Search and filter courses; open course content.                                                                                                                                                                                              |
| Course content                                                    | `/courses/[id]/content`                 | Upload or create material; order or delete a material; add/edit quizzes and questions.                                                                                                                                                       |
| Course lesson view                                                | `/courses/[id]/lessons`                 | Inspect shared lesson and quiz content; admin route is reachable but no special admin action here.                                                                                                                                           |
| Session details                                                   | `/admin/sessions/[sessionId]/details`   | Review timing, teacher/student attendance, visit history, live monitoring, materials, homework.                                                                                                                                              |
| Session materials                                                 | `/admin/sessions/[sessionId]/materials` | Select, order, remove, and save lesson-specific materials before the session.                                                                                                                                                                |
| Session homework                                                  | `/admin/sessions/[sessionId]/homework`  | Create and edit homework questions and inspect recorded work using the shared workspace.                                                                                                                                                     |
| Notifications                                                     | `/admin/notifications`                  | Review service readiness and message delivery log; refresh.                                                                                                                                                                                  |
| Account                                                           | `/account`                              | Edit account name and change password.                                                                                                                                                                                                       |
| Classroom                                                         | `/classroom/[roomId]`                   | Monitor live session via the existing admin permission path. No classroom behavior changed here.                                                                                                                                             |

## Prioritized findings and decisions

1. **Navigation and hierarchy (high):** the sidebar exposed only three broad areas while `/admin` repeated navigation through metric cards and large tiles. Direct links now separate daily requests, people, courses, content, reports, and settings. The overview remains a summary; detailed work opens in its own section.
2. **People management (high):** parent and student lists and student creation shared a large page without clear distinction. They now have direct sections and searchable directories. Student creation and parent linking stay in the student section; parent self-registration remains unchanged.
3. **Workflow context (high):** returning from session details/materials/homework or curriculum lost the selected course. Back links now retain the session or course context.
4. **Long mobile navigation (medium):** `/academy` rendered seven large tab buttons before content. Admin mobile navigation now uses a labeled section picker; desktop buttons use a compact row. Each section gets a concise purpose statement.
5. **Curriculum density and language (medium):** material rows packed ordering, metadata, quiz, and deletion into one line and mixed English with Arabic. Rows now group metadata and actions; controls and modal copy use Arabic, and deletion asks for confirmation.
6. **Existing shared pages (medium):** notification settings, account password management, session material assignment, homework creation, report assessment, policy, and audit already exist. The restructure keeps their APIs and role checks; further backend changes are outside this task.

## Navigation before and after

Before: `لوحة الإدارة` → `الطلبات والمتابعة` → `الدورات والمحتوى` → `إعدادات التنبيهات` → `حسابي`.

After: `متابعة العمل` (overview, enrollment, family requests, sessions); `الأشخاص والدورات` (students, parents, teachers, course management, curriculum); `التقارير والإعدادات` (skills, policy, audit, notifications, account). The home-site link remains separate. Current-section state follows the URL, including nested course and session routes.

## Preservation and limitations

The admin API calls, field names, validation attributes, material and homework models, enrollment actions, authentication, and permissions remain intact. No new dashboard figures or fixture data were added to application code. The account page and notification status page already have focused layouts, so their workflows were inspected and retained. Browser snapshots use seeded local data; they cannot prove real hosted admin operations. Hosted TEST validation is recorded separately from local results.
