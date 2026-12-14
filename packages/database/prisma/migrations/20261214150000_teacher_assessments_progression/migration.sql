ALTER TABLE "PlacementAttempt" ADD COLUMN "skillRatings" JSONB;
ALTER TABLE "TeacherStudentNote" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "TeacherStudentNote" ADD CONSTRAINT "TeacherStudentNote_kind_check" CHECK ("kind" IN ('GENERAL', 'LEVEL_RECOMMENDATION'));
ALTER TABLE "PlacementAttempt" ADD COLUMN "rubricSnapshot" JSONB;
ALTER TABLE "PlacementAttempt" ADD COLUMN "publishedAt" TIMESTAMP(3);

CREATE TABLE "PlacementRubric" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "skills" JSONB NOT NULL,
  "levels" JSONB NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "LevelProgressionRule" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "courseId" TEXT NOT NULL REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "fromLevel" TEXT NOT NULL,
  "toLevel" TEXT NOT NULL,
  "minCompletedLessons" INTEGER NOT NULL DEFAULT 0,
  "minAchievedSkills" INTEGER NOT NULL DEFAULT 0,
  "minPublishedReports" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LevelProgressionRule_minimums_check" CHECK ("minCompletedLessons" >= 0 AND "minAchievedSkills" >= 0 AND "minPublishedReports" >= 0)
);
CREATE UNIQUE INDEX "LevelProgressionRule_courseId_fromLevel_toLevel_key" ON "LevelProgressionRule"("courseId", "fromLevel", "toLevel");

CREATE TABLE "TeacherAttendanceReview" (
  "sessionId" TEXT NOT NULL REFERENCES "ClassSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "studentId" TEXT NOT NULL REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "reviewedById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeacherAttendanceReview_pkey" PRIMARY KEY ("sessionId", "studentId"),
  CONSTRAINT "TeacherAttendanceReview_status_check" CHECK ("status" IN ('PRESENT', 'LATE', 'ABSENT', 'EXCUSED'))
);
CREATE INDEX "TeacherAttendanceReview_studentId_reviewedAt_idx" ON "TeacherAttendanceReview"("studentId", "reviewedAt");

ALTER TABLE "PlacementRubric" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LevelProgressionRule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherAttendanceReview" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PlacementRubric", "LevelProgressionRule", "TeacherAttendanceReview" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "PlacementRubric", "LevelProgressionRule", "TeacherAttendanceReview" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "PlacementRubric", "LevelProgressionRule", "TeacherAttendanceReview" FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON TABLE "PlacementRubric", "LevelProgressionRule", "TeacherAttendanceReview" FROM service_role; END IF;
END $$;
