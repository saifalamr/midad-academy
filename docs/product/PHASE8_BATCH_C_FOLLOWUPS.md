# Phase 8 Batch C handoff

## Scope

p9-13 through p9-18 convert the supplied teacher Stitch layouts into React. The original HTML is unchanged. Teacher-scoped APIs list and assess submitted handwriting, create an assessment from a booked placement slot, publish a rubric-based placement recommendation, evaluate rule-gated level advancement, review attendance, and draft or publish lesson reports. The existing writing and session-report publication services remain in use. Parent monitoring shows attendance corrections and published reports; parent placement results and handwriting progress remain available through their existing scoped APIs. Student notifications are created for writing, placement, and level results.

Handwriting reviews and level decisions are audited. Placement publication and level advancement lock their records and reject repeat or stale actions. Attendance review stores a separate correction from verified classroom joins, requires a reason when contradicting join evidence, and blocks a correction that conflicts with an already published assessed report. No educational threshold or rubric is seeded.

## Visual comparison

Controlled Arabic fixture captures use the original HTML and application at 390px and 1024px with identical fonts, viewport, data, and initial state. The reference DOM is normalized in memory for fixture values; source files are unchanged. Reference, implementation, and side-by-side images are in `phase8-batch-c-visuals/`. Mean absolute RGB error (0–255):

| Screen | 390px | 1024px |
| --- | ---: | ---: |
| p9-13 Handwriting | 1.52 | 0.62 |
| p9-14 Placement schedule | 1.19 | 0.45 |
| p9-15 Placement workspace | 0.91 | 0.43 |
| p9-16 Level progression | 1.90 | 1.14 |
| p9-17 Attendance | 2.35 | 0.38 |
| p9-18 Lesson report | 0.36 | 0.23 |

All 18 additional 320px, 768px, and 1440px checks rendered with no horizontal overflow; English was LTR and the dark theme was active at 768px. Intentional differences from static samples: the handwriting canvas draws verified submitted strokes; placement has no invented automatic score; progression displays configured criteria and verified counts; the lesson report lists only recorded completions and assigned game results. Editing controls appear when opened, preserving the reference's initial layout.

## Migration and dependencies

`20261214150000_teacher_assessments_progression` adds optional placement rubric/result fields, a defaulted `TeacherStudentNote.kind`, and new `PlacementRubric`, `LevelProgressionRule`, and `TeacherAttendanceReview` tables. It changes no existing educational records. The tables have foreign keys, a status constraint, uniqueness where needed, indexes, RLS enabled, and direct Data API role grants revoked. Existing notes are classified `GENERAL`; placement attempts remain unpublished until reviewed. Old API reads remain compatible with the additive fields. The new API requires the migration before startup.

For a future approved hosted rollout: reconcile migration history; back up and verify restore readiness; apply outstanding migrations in filename order, including Batch A `20261214100000_teacher_student_notes`, Batch B `20261214120000_teacher_lesson_homework`, then Batch C `20261214150000_teacher_assessments_progression`; deploy API before web; verify teacher, student, and parent reads. Roll back web first, then API if required; retain additive schema and all records. No hosted migration or deployment occurred.

Administrators must author and activate placement rubrics and course progression rules before those actions can publish. Admin configuration UI remains for the admin phase. Live classroom activity data depends on classroom usage; no recording capability was added. Teacher TOTP and recovery codes remain in the approved account-security batch. Batch A's previously recorded mobile dashboard, workspace, and profile differences remain for final Phase 8 review. Hosted TEST acceptance is pending.
