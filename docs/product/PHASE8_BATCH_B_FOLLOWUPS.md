# Phase 8 Batch B handoff

## Scope

The six teacher screens p9-07 through p9-12 use the original Stitch structure and styling with teacher-scoped session, content, game, homework, and submission records. The original HTML is unchanged. The existing writing editor, legacy homework workspace, reward engine, and student and parent results remain available. Teachers select published academy games and course content; scheduled lessons hold explicit classroom or homework game assignments. Student-specific game access still requires the approved world level, active course entitlement, and published version. Content filters use optional administrator-authored educational categories; uncategorized existing materials remain in **All**. Homework drafts are hidden from student and parent APIs; published grades use the existing one-time teacher grading transaction and family notification.

## Controlled visual comparison

Reference and implementation captures use the same Arabic font, 390px/1024px viewport, date, data, and UI state. The reference DOM was adjusted in memory for the fixture's session title and the real pending-homework tab state; no HTML file was edited. p9-09's incorrect `.jpg` reference was served from its original `.jpeg` asset for the capture; the implementation uses the existing normalized PNG runtime asset. Each screen has a reference PNG, implementation PNG, and side-by-side WebP in `phase8-batch-b-visuals/`. Mean absolute RGB channel error (0–255, lower is closer):

| Screen                    | 390px | 1024px |
| ------------------------- | ----: | -----: |
| p9-07 Lesson preparation  |  0.97 |   0.46 |
| p9-08 Content library     |  1.75 |   0.83 |
| p9-09 Game library        |  0.51 |   0.38 |
| p9-10 Homework management |  2.52 |   1.03 |
| p9-11 Homework creation   |  1.34 |   0.40 |
| p9-12 Homework grading    |  3.13 |   1.07 |

All 18 additional 320px, 768px, and 1440px checks had no horizontal overflow. All six 768px English states rendered LTR on the dark surface. Six browser interaction smoke checks passed. The grading screen retains a small question-score editing control because the real server validates each question score before publishing; the static Stitch example shows only a total. Actual course titles, approved content, games, submissions, and scores can differ from Stitch's sample records. Batch A's recorded mobile dashboard, course workspace, and student profile differences remain for later review.

## Migration and dependencies

`20261214120000_teacher_lesson_homework` adds `SessionHomework.instructions` and nullable `publishedAt`, optional `CourseContent.category`, plus `TeacherGameAssignment` with foreign keys, mode check, scoped uniqueness, indexes, RLS, and revoked direct Data API grants. Existing homework gets the database default publication time, so previously assigned work stays visible; the migration changes no existing grades or answers. Existing content categories remain null until an administrator sets them. The old API remains compatible with these additive fields. The new API requires this migration before it starts. The application database role must own or be granted access to the new table.

After explicit hosted approval: reconcile migration history, take and verify a backup, apply all pending migrations in order (including Batch A `20261214100000_teacher_student_notes`, then this migration), deploy API, deploy web, and verify teacher/child access. Roll back web before API; retain the additive schema and existing records if reverting code. No hosted migration, deployment, or database reset was performed.

Admin publication of course materials and game versions is required for library content. Live classroom launch controls for assigned games belong to the classroom phase. Admin educational configuration and mandatory teacher TOTP with recovery codes remain in their approved future batches. Hosted TEST acceptance is outstanding.

## Local checks

Targeted API authorization and workflow test passed in the isolated local database, including cross-teacher denial, draft invisibility to parents and students, game assignment uniqueness, student-specific access, grading publication, and repeat-grade rejection. API and web TypeScript checks, Prisma validation, API/web production builds, screenshot comparison, and browser interaction/responsive checks passed locally.
