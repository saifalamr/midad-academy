ALTER TABLE "SessionHomework" ADD COLUMN "instructions" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SessionHomework" ADD COLUMN "publishedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "CourseContent" ADD COLUMN "category" TEXT;
ALTER TABLE "CourseContent" ADD CONSTRAINT "CourseContent_category_check" CHECK ("category" IN ('LETTERS_VOCABULARY', 'READING', 'AUDIO', 'WORKSHEET'));

CREATE TABLE "TeacherGameAssignment" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "gameId" TEXT NOT NULL,
  "studentId" TEXT,
  "mode" TEXT NOT NULL,
  "assignedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeacherGameAssignment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TeacherGameAssignment_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TeacherGameAssignment_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "EducationalGame"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TeacherGameAssignment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TeacherGameAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherGameAssignment_mode_check" CHECK ("mode" IN ('CLASSROOM', 'HOMEWORK'))
);
CREATE INDEX "TeacherGameAssignment_sessionId_mode_idx" ON "TeacherGameAssignment"("sessionId", "mode");
CREATE INDEX "TeacherGameAssignment_studentId_createdAt_idx" ON "TeacherGameAssignment"("studentId", "createdAt");
CREATE UNIQUE INDEX "TeacherGameAssignment_unique_group" ON "TeacherGameAssignment"("sessionId", "gameId", "mode") WHERE "studentId" IS NULL;
CREATE UNIQUE INDEX "TeacherGameAssignment_unique_student" ON "TeacherGameAssignment"("sessionId", "gameId", "mode", "studentId") WHERE "studentId" IS NOT NULL;
ALTER TABLE "TeacherGameAssignment" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "TeacherGameAssignment" FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "TeacherGameAssignment" FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "TeacherGameAssignment" FROM authenticated; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON TABLE "TeacherGameAssignment" FROM service_role; END IF;
END $$;
