# Parent, student, teacher, and classroom organization

Baseline: TEST frontend `c3dbdaa140017f1968d4a83c33eb876ba4504380`; TEST API `2b30f66467759565b19d465f0e77f8a34a34b360`. This work builds on the admin organization PR and changes frontend hierarchy and presentation only.

## Information architecture thesis

Organize each role around its next real task, then show the related records and tools in the context of the child, course, or session. Navigation uses direct, grouped destinations on the RTL side; no essential page depends on finding a hidden “More” control.

| Role           | Primary journey                                                                      | Secondary destinations                           | Existing access boundary                      |
| -------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------- |
| Parent         | Choose a child → see the next class or enrollment step → review learning and results | Family requests, homework, WhatsApp log, account | Own children and their published results only |
| Student        | See the next learning action → enter class or continue course → finish homework      | Schedule, progress, account                      | Own enrollment and assignments only           |
| Teacher        | See the next class → prepare materials and writing → teach → review work and reports | Students, course content, account                | Assigned courses and sessions only            |
| Live classroom | Join → orient to call and lesson → use role-allowed tools → leave/end                | Whiteboard focus, materials, call controls       | Backend and media grants remain role-scoped   |

## Route and action inventory

- Parent: `/parent`, `/academy`, `/courses`, `/parent/homework`, `/parent/notifications`, `/account`, `/sessions/[id]`, `/classroom/[roomId]`. Dashboard includes child switcher, next lesson, course progress, writing progress, attendance, teacher reports, CSV export, and contact link.
- Student: `/student`, `/courses`, `/courses/[id]/lessons`, `/student/homework`, `/student/homework/[sessionId]`, `/writing/[id]`, `/sessions/[id]`, `/account`, `/classroom/[roomId]`. Dashboard includes next class, course continuation, schedule, results, and optional progress statistics.
- Teacher: `/teacher`, `/courses`, `/teacher/students`, `/teacher/homework`, `/teacher/homework/[sessionId]`, `/teacher/review-answers`, `/teacher/reports`, `/teacher/sessions/[sessionId]/materials`, `/sessions/[id]/writing`, `/account`, `/classroom/[roomId]`. Dashboard includes next class, preparation, other sessions, and assigned courses.
- Classroom: `/classroom/[roomId]` has lobby, join/retry, live call strip, whiteboard, lesson/material tabs, role-specific call tools, picture-in-picture focus mode, sharing dialog, leave/end, and exit states.

## Baseline findings and hierarchy contract

1. Non-admin navigation uses a short sidebar plus a “More” disclosure. Secondary destinations are hard to predict and the active section lacks the same persistent wayfinding as admin. Use the existing admin shell structure for all roles with role-specific groups and clear current-page indication.
2. Parent overview places registration, service requests, child selection, next class, metrics, courses, attendance, writing results, and reports in one long stream. Lead with the selected child and next action; keep records grouped after the course context and disclose detail where useful.
3. Student overview already leads with a next action but repeats course, schedule, results, and achievement surfaces with different density. Keep the next action prominent, consolidate navigation and spacing, and retain optional progress behind its disclosure.
4. Teacher overview leads with the next session but preparation links and review destinations use differing treatments. Keep “start/return to class” primary; group preparation in the session and review tools in a compact secondary row.
5. Classroom uses a separate layout and remains intentionally immersive. Preserve its media and role controls; improve visual grouping, spacing, and responsive behavior without moving controls out of their permissions context.

Visual contract: reuse Medad navy/gold, Arabic type, translucent light/dark surfaces, rounded controls, and focus states from the TEST admin panel. Use one page `h1`, compact section headers, a single clear primary action per task context, 44px mobile targets, and no horizontal page overflow. Keep the classroom whiteboard and video function above decorative chrome.

## Verification boundary

Local browser screenshots use seeded preview accounts. They demonstrate layout and interactions but are not hosted TEST evidence. Hosted authenticated role and media checks require a reachable TEST browser and appropriate test accounts.

## Implemented organization

- Parent, teacher, and student now share the same grouped RTL workspace navigation, active location, mobile drawer, header, and persistent dark mode as administration. The public site link and all existing destinations remain reachable.
- Parent overview leads with child selection and the next class or enrollment action. Attendance counts and exercise grades remain available through named disclosures, leaving courses visible earlier.
- Student overview leads with the next learning action. Achievement statistics remain available on demand below it.
- Teacher overview groups the next session and its preparation, then correction links and compact course cards.
- The live classroom keeps its independent teaching layout, media permissions, board, and picture-in-picture behavior. Its lobby, control surfaces, and responsive spacing use the same restrained surfaces as the workspaces.

The application/API schemas and permission checks are unchanged. All visuals are backed by the existing data and controls.
