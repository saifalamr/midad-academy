# Phase 8 Batch A handoff

## Scope and evidence

The six teacher screens p9-01 through p9-06 now use teacher-scoped API records. Original Stitch HTML is unchanged. The old teacher dashboard remains at `/teacher/legacy` so its existing classroom, writing, grading, report, and course actions remain reachable from the new **More** navigation. The new calendar lists assigned lessons, booked placement assessments, and proposed availability; teachers can propose individual slots, which remain unavailable until administrator approval. Student notes are append-only and audited. Course and student reads, note writes, and proposals require the authenticated assigned teacher. No teacher control was added for unapproved educational rubrics or level thresholds.

Controlled fixture captures at 390px and 1024px are in `phase8-batch-a-visuals/` with `metrics.json` and `responsive.json`. Mean absolute RGB channel error (0–255; lower is closer), using the shared screenshot height:

| Screen                 | 390px | 1024px |
| ---------------------- | ----: | -----: |
| p9-01 Dashboard        | 10.41 |   2.49 |
| p9-02 Calendar         |  4.39 |   1.74 |
| p9-03 Courses          |  2.93 |   1.32 |
| p9-04 Course workspace |  9.21 |   1.25 |
| p9-05 Students         |  2.50 |   1.09 |
| p9-06 Student profile  | 10.18 |   1.37 |

The 18 additional 320px, 768px, and 1440px checks found no horizontal overflow or direction failure; the 768px English state used LTR and the dark surface. Remaining mobile differences: the dashboard is 36px shorter than the static reference because real messages and quick actions differ; course workspace is 12px taller because units are individual content records rather than invented bundled units; student profile is 30px shorter because it displays verified skill statuses, homework counts, and published reports instead of sample percentages and prose. The reference's level recommendation button scrolls to the teacher's notes; formal advancement remains dependent on admin-configured assessment criteria in a later batch. These screens are not claimed pixel-perfect.

## Migration and later controls

`20261214100000_teacher_student_notes` adds only `TeacherStudentNote` with foreign keys, body length constraint, teacher/student/course indexes, RLS enabled, and direct Data API role grants revoked. It does not update or delete existing data. The API database role must own or have explicit access to the table. After explicit hosted deployment approval: reconcile migration history, take a verified backup, apply pending migrations in order, deploy the API, then deploy the web app. Roll back web first; if reverting the API, retain compatibility with notes already written. No hosted migration or deployment occurred.

Batch B–D still own content/game selection, homework creation and grading, handwriting, placement, attendance, level assessment and approval against admin-configured criteria, supervised parent communication, notifications, and mandatory TOTP with single-use recovery codes. Admin approval UI for proposed slots and configured rubrics belongs to the admin phase. Live classroom controls and no-recording policy stay with the classroom phase.

Targeted Phase 8 API test, two browser interaction tests, Prisma validation, API/web TypeScript, and web production build passed locally. The API test used an isolated local preview database and included cross-teacher denial and overlapping proposal rejection. Hosted TEST acceptance is outstanding.
